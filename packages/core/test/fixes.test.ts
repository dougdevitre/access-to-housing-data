import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { SchemaIndex, applySafeFixes, parseLooseNumber, parseUsDate, planFix, validateRecords, checkFairHousing, calculateMonthlyCost, buildFinderHtml, sampleAffordableListings, toFinderListings, type Schema } from '../src/index.js';

const schema = JSON.parse(readFileSync(new URL('../../../data/schema.json', import.meta.url), 'utf8')) as Schema;
const index = new SchemaIndex(schema);

describe('fixes', () => {
  it('parses loose numbers and US dates', () => {
    expect(parseLooseNumber('$450k')).toBe(450000);
    expect(parseLooseNumber(' 1,200 ')).toBe(1200);
    expect(parseLooseNumber('1.2M')).toBe(1200000);
    expect(parseLooseNumber('abc')).toBeNull();
    expect(parseUsDate('3/1/2026')).toBe('2026-03-01');
    expect(parseUsDate('2/30/2026')).toBeNull();
  });

  it('applies safe fixes and leaves the record valid', () => {
    const records = [{ ListPrice: '$450k', listingid: 'A1', StandardStatus: 'active' }];
    const issues = validateRecords(index, 'Property', records);
    const { records: fixed, applied } = applySafeFixes(index, 'Property', records, issues);
    expect(applied).toBeGreaterThanOrEqual(3);
    expect(fixed[0]).toMatchObject({ ListPrice: 450000, ListingId: 'A1', StandardStatus: 'Active' });
    const after = validateRecords(index, 'Property', fixed).filter((i) => i.severity !== 'info');
    expect(after.filter((i) => ['TYPE_MISMATCH', 'FIELD_NAME_CASE', 'LOOKUP_CASE'].includes(i.code))).toHaveLength(0);
  });

  it('marks spelling guesses as not safe', () => {
    const rec = { StandardStatus: 'Actve' };
    const issue = validateRecords(index, 'Property', [rec]).find((i) => i.field === 'StandardStatus')!;
    const plan = planFix(index, 'Property', rec, issue)!;
    expect(plan.safe).toBe(false);
    expect(plan.apply(rec).StandardStatus).toBe('Active');
  });
});

describe('spanish', () => {
  it('translates Fair Housing findings', () => {
    const r = checkFairHousing('No children allowed', 'es');
    expect(r.findings[0]!.message).toMatch(/niños/);
  });
  it('translates the cost summary', () => {
    const r = calculateMonthlyCost({ mode: 'rent', rentMonthly: 1000, householdIncomeAnnual: 30000 }, 'es');
    expect(r.summary).toMatch(/40% del ingreso/);
  });
  it('builds a Spanish finder page with the same script', () => {
    const listings = toFinderListings(sampleAffordableListings());
    const en = buildFinderHtml({ title: 'T', organization: 'O', listings, updated: '2026-12-01' });
    const es = buildFinderHtml({ title: 'T', organization: 'O', listings, updated: '2026-12-01', lang: 'es' });
    expect(es).toContain('lang="es"');
    expect(es).toContain('Personas en su hogar');
    const script = (h: string) => /<script>([\s\S]*?)<\/script>/.exec(h)?.[1];
    expect(script(es)).toBe(script(en));
  });
});

describe('Spanish ad text', () => {
  it('flags explicit Spanish preferences with the matching rule', () => {
    const r = checkFairHousing('Solo adultos, no se aceptan niños. Ideal para una pareja. No se aceptan vales de vivienda. Vecindario exclusivo.', 'es');
    const ids = r.findings.map((f) => f.ruleId);
    expect(ids).toEqual(expect.arrayContaining(['adults-only', 'no-children', 'singles-couples', 'source-of-income', 'neighborhood-character']));
    expect(r.findings.find((f) => f.ruleId === 'no-children')!.message).toMatch(/niños/);
  });
  it('does not flag neutral Spanish descriptions', () => {
    const r = checkFairHousing('Casa de tres recámaras con patio, cerca de la parada de autobús y del parque. Rampa para silla de ruedas.');
    expect(r.findings).toHaveLength(0);
  });
  it('still checks English text the same way', () => {
    expect(checkFairHousing('Adults only, no kids').likely).toBe(2);
  });
});
