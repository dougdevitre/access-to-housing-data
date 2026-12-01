import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  SchemaIndex,
  applyMapping,
  checkFairHousing,
  filterChanges,
  generateQuiz,
  suggestMappings,
  summarizeChanges,
  type Schema,
} from '../src/index.js';

const schema = JSON.parse(readFileSync(new URL('../../../data/schema.json', import.meta.url), 'utf8')) as Schema;
const index = new SchemaIndex(schema);

describe('field mapper', () => {
  const cols = ['MLS #', 'Price', 'Beds', 'Baths', 'SqFt', 'Zip', 'City', 'Year Built', 'Totally Unknown Column'];
  const result = suggestMappings(index, 'Property', cols);
  const target = (s: string) => result.find((r) => r.source === s)?.target;

  it('maps common legacy columns', () => {
    expect(target('MLS #')).toBe('ListingId');
    expect(target('Price')).toBe('ListPrice');
    expect(target('Beds')).toBe('BedroomsTotal');
    expect(target('SqFt')).toBe('LivingArea');
    expect(target('Zip')).toBe('PostalCode');
    expect(target('City')).toBe('City');
    expect(target('Year Built')).toBe('YearBuilt');
    expect(suggestMappings(index, 'Property', ['Status'])[0]?.target).toBe('StandardStatus');
    expect(target('Totally Unknown Column')).toBeNull();
  });

  it('never maps two columns to the same field, preferring the better match', () => {
    const r = suggestMappings(index, 'Property', ['Price', 'list_price']);
    expect(r.find((x) => x.source === 'list_price')?.target).toBe('ListPrice');
    expect(r.find((x) => x.source === 'Price')?.target).toBeNull();
  });

  it('applies a mapping', () => {
    expect(applyMapping([{ Beds: '3', X: 'y' }], { Beds: 'BedroomsTotal', X: null })).toEqual([{ BedroomsTotal: '3' }]);
  });
});

describe('changes', () => {
  it('filters and summarizes the change log', () => {
    const adds = filterChanges(schema.changes, { changeType: 'Addition', resource: 'Property' });
    expect(adds.length).toBeGreaterThan(0);
    expect(adds.every((c) => c.changeType === 'Addition' && c.resource === 'Property')).toBe(true);
    expect(summarizeChanges(schema.changes).total).toBe(schema.changes.length);
  });
});

describe('quiz', () => {
  it('builds valid, reproducible questions', () => {
    const a = generateQuiz(index, { count: 15, seed: 9 });
    expect(a).toEqual(generateQuiz(index, { count: 15, seed: 9 }));
    expect(a.length).toBe(15);
    for (const q of a) {
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.options[q.answer]).toBeDefined();
    }
  });
});

describe('fair housing checker', () => {
  const ids = (t: string) => checkFairHousing(t).findings.map((f) => f.ruleId);

  it('flags explicit preferences HUD guidance describes', () => {
    expect(ids('Adults only, no kids.')).toEqual(['adults-only', 'no-children']);
    expect(ids('Perfect for a couple')).toContain('singles-couples');
    expect(ids('Christian home')).toContain('religion-preference');
    expect(ids('No wheelchairs')).toContain('disability-exclusion');
    expect(ids('white family neighborhood')).toContain('color-preference');
  });

  it('does not flag phrases HUD guidance calls acceptable', () => {
    const ok = 'Master bedroom, family room, mother-in-law suite, walk-in closet, walking distance to the bus, wheelchair ramp, quiet streets, white kitchen cabinets, two bedroom.';
    expect(checkFairHousing(ok).findings).toEqual([]);
  });

  it('marks age-restricted and steering wording for review, not as a likely issue', () => {
    const r = checkFairHousing('55+ community near great schools');
    expect(r.likely).toBe(0);
    expect(r.review).toBe(2);
  });

  it('reports offsets into the original text', () => {
    const text = 'Lovely. Adults only.';
    const [f] = checkFairHousing(text).findings;
    expect(text.slice(f!.start, f!.end)).toBe('Adults only');
  });
});
