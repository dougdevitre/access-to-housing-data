import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  AFFORDABILITY_FIELDS,
  SchemaIndex,
  calculateMonthlyCost,
  checkAffordability,
  checkFairHousing,
  generateCode,
  generateMockRecords,
  monthlyMortgagePayment,
  validateRecords,
  withAffordabilityAddOn,
  type Schema,
} from '../src/index.js';

const base = JSON.parse(readFileSync(new URL('../../../data/schema.json', import.meta.url), 'utf8')) as Schema;
const index = new SchemaIndex(withAffordabilityAddOn(base));
const today = new Date('2026-12-01T00:00:00Z');

describe('affordability add-on', () => {
  it('adds prefixed fields without touching the official ones', () => {
    expect(AFFORDABILITY_FIELDS.every((f) => f.name.startsWith('AH_'))).toBe(true);
    expect(AFFORDABILITY_FIELDS.some((f) => base.fields.some((b) => b.name === f.name))).toBe(false);
    expect(index.field('Property', 'AH_MaxIncomePercentAMI')?.extension).toBeDefined();
    expect(withAffordabilityAddOn(withAffordabilityAddOn(base)).fields.length).toBe(index.schema.fields.length);
  });

  it('validates add-on values like standard fields', () => {
    const issues = validateRecords(index, 'Property', [{ AH_WaitlistStatus: 'Maybe', AH_MaxIncomePercentAMI: 'sixty' }]);
    expect(issues.map((i) => i.code).sort()).toEqual(['LOOKUP_NOT_ALLOWED', 'TYPE_MISMATCH']);
  });

  it('runs cross-field checks', () => {
    const codes = (r: Record<string, unknown>) => checkAffordability(r, 0, today).map((i) => `${i.field}:${i.severity}`);
    expect(codes({ AH_IncomeRestrictedYN: true })).toContain('AH_MaxIncomePercentAMI:warning');
    expect(codes({ AH_MaxIncomePercentAMI: 300 })).toContain('AH_MaxIncomePercentAMI:error');
    expect(codes({ AH_AffordabilityStartDate: '2030-01-01', AH_AffordabilityEndDate: '2020-01-01' })).toContain('AH_AffordabilityEndDate:error');
    expect(codes({ AH_AffordabilityEndDate: '2029-01-01' })).toContain('AH_AffordabilityEndDate:info');
    expect(codes({ AH_AffordabilityProgram: ['HOME Investment Partnerships'], AH_IncomeRestrictedYN: true, AH_MaxIncomePercentAMI: 60, AH_ManagingOrganization: 'X', AH_VouchersAcceptedYN: false })).toEqual([
      'AH_VouchersAcceptedYN:warning',
    ]);
  });

  it('is applied by the validator on request, including CSV text', () => {
    const csvRow = { AH_IncomeRestrictedYN: 'yes', AH_AffordabilityEndDate: '2020-01-01', AH_AffordabilityStartDate: '2025-01-01' };
    const issues = validateRecords(index, 'Property', [csvRow], { coerceStrings: true, affordability: true });
    expect(issues.some((i) => i.code === 'AFFORDABILITY' && i.severity === 'error')).toBe(true);
  });

  it('stays out of mock data and default codegen', () => {
    const [rec] = generateMockRecords(index, 'Property', { count: 1 });
    expect(Object.keys(rec!).some((k) => k.startsWith('AH_'))).toBe(false);
    expect(generateCode(index, 'typescript', { resources: ['Property'] })).not.toContain('AH_');
    expect(generateCode(index, 'typescript', { resources: ['Property'], includeExtensions: true })).toContain('AH_MaxIncomePercentAMI');
  });
});

describe('monthly cost calculator', () => {
  it('computes a standard mortgage payment', () => {
    expect(monthlyMortgagePayment(193000, 6.5, 30)).toBeCloseTo(1219.89, 1);
    expect(monthlyMortgagePayment(120000, 0, 10)).toBeCloseTo(1000, 5);
  });

  it('applies HUD cost-burden levels', () => {
    const at = (rent: number) => calculateMonthlyCost({ mode: 'rent', rentMonthly: rent, householdIncomeAnnual: 48000 });
    expect(at(1200).level).toBe('affordable'); // exactly 30%
    expect(at(1300).level).toBe('cost-burdened');
    expect(at(2100).level).toBe('severely-cost-burdened');
    expect(at(1200).affordableMonthlyAt30).toBe(1200);
    expect(calculateMonthlyCost({ mode: 'rent', rentMonthly: 900, householdIncomeAnnual: 0 }).level).toBeNull();
  });
});

describe('source-of-income wording', () => {
  it('flags voucher refusals for review, not as a federal violation', () => {
    const r = checkFairHousing('Nice 2BR. No Section 8. Vouchers not accepted.');
    expect(r.findings.map((f) => f.ruleId)).toEqual(['source-of-income', 'source-of-income']);
    expect(r.likely).toBe(0);
  });
  it('does not flag neutral program mentions', () => {
    expect(checkFairHousing('Section 8 vouchers welcome. Income-restricted at 60% AMI.').findings).toEqual([]);
  });
});
