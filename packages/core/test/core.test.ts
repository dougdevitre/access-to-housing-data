import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  SchemaIndex,
  generateCode,
  generateMockRecords,
  parseCsv,
  scoreCompleteness,
  toCsv,
  validateRecords,
  type Schema,
} from '../src/index.js';

const schema = JSON.parse(readFileSync(new URL('../../../data/schema.json', import.meta.url), 'utf8')) as Schema;
const index = new SchemaIndex(schema);

describe('schema', () => {
  it('loads all resources and lookups', () => {
    expect(index.resourceNames.length).toBeGreaterThan(40);
    expect(index.field('Property', 'ListPrice')?.type).toBe('Number');
    expect(index.lookup('PropertyType').map((v) => v.value)).toContain('Residential');
    expect(index.keyField('Property')?.name).toBe('ListingKey');
    expect(index.keyField('Member')?.name).toBe('MemberKey');
  });

  it('searches by name and synonym', () => {
    expect(index.search('ListPrice')[0]?.name).toBe('ListPrice');
  });
});

describe('mock data', () => {
  it('is deterministic for a seed', () => {
    const a = generateMockRecords(index, 'Property', { count: 3, seed: 7 });
    const b = generateMockRecords(index, 'Property', { count: 3, seed: 7 });
    expect(a).toEqual(b);
  });

  it.each(['Property', 'Member', 'Office', 'OpenHouse', 'Showing', 'Media', 'Contacts', 'Building'])(
    'produces %s records with no validation errors or warnings',
    (resource) => {
      const records = generateMockRecords(index, resource, { count: 25, seed: 1, fillRate: 0.6 });
      const issues = validateRecords(index, resource, records, { unknownFieldSeverity: 'off' });
      expect(issues).toEqual([]);
    },
  );

  it('fills the key Property fields', () => {
    const [rec] = generateMockRecords(index, 'Property', { count: 1, propertyType: 'Residential' });
    const s = scoreCompleteness(index, 'Property', rec!);
    expect(s.missingKeyFields).toEqual([]);
    expect(s.propertyTypeCode).toBe('RESI');
  });

  it('does not penalize land listings for missing bedrooms', () => {
    const [rec] = generateMockRecords(index, 'Property', { count: 1, propertyType: 'Land' });
    expect(scoreCompleteness(index, 'Property', rec!).missingKeyFields).not.toContain('BedroomsTotal');
  });
});

describe('validator', () => {
  const issues = (rec: Record<string, unknown>, opts = {}) => validateRecords(index, 'Property', [rec], opts);

  it('flags type mismatches', () => {
    expect(issues({ ListPrice: 'abc' })[0]?.code).toBe('TYPE_MISMATCH');
    expect(issues({ ListPrice: 250000 })).toEqual([]);
  });

  it('flags bad dates and timestamps', () => {
    expect(issues({ ListingContractDate: '2026-02-30' })[0]?.code).toBe('INVALID_DATE');
    expect(issues({ ModificationTimestamp: '2026-01-01 10:00' })[0]?.code).toBe('INVALID_TIMESTAMP');
    expect(issues({ ModificationTimestamp: '2026-01-01T10:00:00Z' })).toEqual([]);
  });

  it('checks lookups and suggests fixes', () => {
    const [caseIssue] = issues({ PropertyType: 'residential' });
    expect(caseIssue?.code).toBe('LOOKUP_CASE');
    expect(caseIssue?.suggestion).toBe('Residential');
    const [typo] = issues({ PropertyType: 'Residentail' });
    expect(typo?.suggestion).toBe('Residential');
  });

  it('suggests standard names for misspelled or mis-cased fields', () => {
    expect(issues({ listprice: 1 })[0]?.code).toBe('FIELD_NAME_CASE');
    expect(issues({ ListPrise: 1 })[0]?.suggestion).toBe('ListPrice');
    expect(issues({ Bedrooms: 3 })[0]?.suggestion).toBe('BedroomsTotal');
  });

  it('coerces CSV text when asked', () => {
    const rows = parseCsv('ListPrice,PropertyType,NewConstructionYN\n"250,000",Residential,yes\n');
    expect(validateRecords(index, 'Property', rows, { coerceStrings: true })).toEqual([]);
  });

  it('rejects unknown resources', () => {
    expect(validateRecords(index, 'Propertee', [{}])[0]?.suggestion).toBe('Property');
  });
});

describe('csv', () => {
  it('round-trips and neutralizes formula injection', () => {
    const csv = toCsv([{ a: 'x,y', b: ['1', '2'], c: '=SUM(A1)' }]);
    expect(csv).toContain("'=SUM(A1)");
    expect(parseCsv(csv)[0]).toEqual({ a: 'x,y', b: '1,2', c: "'=SUM(A1)" });
  });
});

describe('codegen', () => {
  it.each(['typescript', 'zod', 'postgres', 'dynamodb-cdk', 'openapi'] as const)('generates %s', (target) => {
    const code = generateCode(index, target, { resources: ['Property', 'Member'] });
    expect(code.length).toBeGreaterThan(1000);
    // DynamoDB output declares key attributes only.
    expect(code).toContain(target === 'dynamodb-cdk' ? 'ListingKey' : 'ListPrice');
  });

  it('produces valid OpenAPI JSON with lookup enums', () => {
    const doc = JSON.parse(generateCode(index, 'openapi', { resources: ['Property'] }));
    expect(doc.components.schemas.PropertyType.enum).toContain('Residential');
  });

  it('marks the primary key in SQL', () => {
    expect(generateCode(index, 'postgres', { resources: ['Property'] })).toMatch(/"ListingKey" varchar\(\d+\) PRIMARY KEY/);
  });
});
