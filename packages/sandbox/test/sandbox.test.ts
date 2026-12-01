import { describe, expect, it } from 'vitest';
import { MockStore, QueryError, loadIndex } from '../src/store.js';

const store = new MockStore(loadIndex(new URL('../../../data/schema.json', import.meta.url).pathname), { count: 100 });

describe('sandbox store', () => {
  it('links properties to members and offices', () => {
    const p = store.all('Property')![0]!;
    const agent = store.byKey('Member', String(p.ListAgentKey));
    expect(agent).toBeDefined();
    expect(p.ListOfficeKey).toBe(agent!.OfficeKey);
  });

  it('filters, sorts, selects and pages', () => {
    const { value, count } = store.query('Property', {
      filter: "PropertyType eq 'Residential' and ListPrice le 600000",
      orderby: 'ListPrice desc',
      select: 'ListingKey,ListPrice,PropertyType',
      top: 3,
    });
    expect(count).toBeGreaterThan(0);
    expect(value.length).toBeLessThanOrEqual(3);
    for (const r of value) {
      expect(Object.keys(r).sort()).toEqual(['ListPrice', 'ListingKey', 'PropertyType']);
      expect(r.PropertyType).toBe('Residential');
      expect(Number(r.ListPrice)).toBeLessThanOrEqual(600000);
    }
    const prices = value.map((r) => Number(r.ListPrice));
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });

  it('supports or and contains with quoted values', () => {
    const { count } = store.query('Property', { filter: "contains(City,'cedar') or City eq 'O''Brien'" });
    expect(count).toBeGreaterThan(0);
  });

  it('rejects unknown fields and bad syntax', () => {
    expect(() => store.query('Property', { filter: 'Nope eq 1' })).toThrow(QueryError);
    expect(() => store.query('Property', { filter: 'ListPrice ~ 1' })).toThrow(QueryError);
    expect(() => store.query('Property', { select: 'Nope' })).toThrow(QueryError);
    expect(() => store.query('Nope', {})).toThrow(QueryError);
  });
});
