import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaIndex, generateMockRecords, type DataRecord, type Schema } from '@access-to-housing-data/core';

export function loadIndex(path = process.env.AHD_SCHEMA): SchemaIndex {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = path ? [resolve(path)] : [resolve(here, '../schema.json'), resolve(here, '../../../data/schema.json')];
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error(`schema.json not found (looked in: ${candidates.join(', ')})`);
  return new SchemaIndex(JSON.parse(readFileSync(found, 'utf8')) as Schema);
}

export const SERVED_RESOURCES = ['Property', 'Member', 'Office', 'OpenHouse', 'Media', 'Teams', 'Showing'] as const;

/** In-memory, fictional, dictionary-shaped data with consistent keys across resources. */
export class MockStore {
  readonly index: SchemaIndex;
  private readonly data = new Map<string, DataRecord[]>();

  constructor(index: SchemaIndex, opts: { count?: number; seed?: number } = {}) {
    this.index = index;
    const count = opts.count ?? 200;
    const seed = opts.seed ?? 42;
    const small = Math.max(5, Math.round(count / 10));
    const gen = (r: string, n: number, s: number) => generateMockRecords(index, r, { count: n, seed: seed + s, fillRate: 0.25 });

    const offices = gen('Office', Math.max(3, Math.round(count / 40)), 1);
    const members: DataRecord[] = gen('Member', small, 2).map((m, i) => ({ ...m, OfficeKey: offices[i % offices.length]!.OfficeKey }));
    const properties: DataRecord[] = gen('Property', count, 3).map((p, i) => {
      const agent = members[i % members.length]!;
      return { ...p, ListAgentKey: agent.MemberKey, ListOfficeKey: agent.OfficeKey };
    });
    const link = (r: string, n: number, s: number) =>
      gen(r, n, s).map((x, i) => ({ ...x, ListingKey: properties[i % properties.length]!.ListingKey }));

    this.data.set('Office', offices);
    this.data.set('Member', members);
    this.data.set('Property', properties);
    this.data.set('OpenHouse', link('OpenHouse', small, 4));
    this.data.set('Media', gen('Media', count, 5).map((m, i) => ({ ...m, ResourceRecordKey: properties[i % properties.length]!.ListingKey, ResourceName: 'Property' })));
    this.data.set('Teams', gen('Teams', Math.max(2, Math.round(small / 3)), 6));
    this.data.set('Showing', link('Showing', small, 7));
  }

  resources(): string[] {
    return [...this.data.keys()];
  }

  all(resource: string): DataRecord[] | undefined {
    return this.data.get(resource);
  }

  byKey(resource: string, key: string): DataRecord | undefined {
    const keyField = this.index.keyField(resource)?.name;
    return keyField ? this.data.get(resource)?.find((r) => r[keyField] === key) : undefined;
  }

  query(resource: string, q: QueryOptions): { value: DataRecord[]; count: number } {
    const rows = this.data.get(resource);
    if (!rows) throw new QueryError(404, `Resource "${resource}" is not served. Try: ${this.resources().join(', ')}`);
    const known = (f: string) => {
      if (!this.index.field(resource, f)) throw new QueryError(400, `Unknown field "${f}" on ${resource}`);
    };

    let out = rows;
    if (q.filter) {
      const pred = compileFilter(q.filter, known);
      out = out.filter(pred);
    }
    const count = out.length;
    if (q.orderby) {
      const [field = '', dir = 'asc'] = q.orderby.trim().split(/\s+/);
      known(field);
      const sign = dir.toLowerCase() === 'desc' ? -1 : 1;
      out = [...out].sort((a, b) => sign * compare(a[field], b[field]));
    }
    const skip = Math.max(0, q.skip ?? 0);
    const top = Math.min(1000, Math.max(1, q.top ?? 100));
    out = out.slice(skip, skip + top);
    if (q.select) {
      const fields = q.select.split(',').map((s) => s.trim()).filter(Boolean);
      fields.forEach(known);
      out = out.map((r) => Object.fromEntries(fields.filter((f) => f in r).map((f) => [f, r[f]])));
    }
    return { value: out, count };
  }
}

export interface QueryOptions {
  filter?: string;
  select?: string;
  orderby?: string;
  top?: number;
  skip?: number;
}

export class QueryError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function compare(a: unknown, b: unknown): number {
  if (a == null) return b == null ? 0 : 1;
  if (b == null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b));
}

/**
 * A small subset of OData $filter: comparisons (eq ne gt ge lt le), contains(Field,'text'),
 * joined with "and" / "or" (and binds tighter; no parentheses).
 * Values: 'single-quoted strings', numbers, true, false, null.
 */
export function compileFilter(expr: string, checkField: (f: string) => void): (r: DataRecord) => boolean {
  if (expr.length > 2000) throw new QueryError(400, '$filter is too long');
  const orParts = splitOutsideQuotes(expr, ' or ');
  const ors = orParts.map((part) => splitOutsideQuotes(part, ' and ').map((c) => compileClause(c.trim(), checkField)));
  return (r) => ors.some((ands) => ands.every((p) => p(r)));
}

function splitOutsideQuotes(s: string, sep: string): string[] {
  const out: string[] = [];
  let quoted = false;
  let start = 0;
  const lower = s.toLowerCase();
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "'") quoted = !quoted;
    else if (!quoted && lower.startsWith(sep, i)) {
      out.push(s.slice(start, i));
      start = i + sep.length;
      i += sep.length - 1;
    }
  }
  out.push(s.slice(start));
  return out;
}

function parseValue(raw: string): unknown {
  const v = raw.trim();
  if (/^'.*'$/s.test(v)) return v.slice(1, -1).replace(/''/g, "'");
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v === 'null') return null;
  const n = Number(v);
  if (v !== '' && Number.isFinite(n)) return n;
  throw new QueryError(400, `Can't read value ${v}`);
}

function compileClause(clause: string, checkField: (f: string) => void): (r: DataRecord) => boolean {
  const fn = /^contains\(\s*([A-Za-z0-9_]+)\s*,\s*('(?:[^']|'')*')\s*\)$/i.exec(clause);
  if (fn) {
    const [, field, raw] = fn;
    checkField(field!);
    const needle = String(parseValue(raw!)).toLowerCase();
    return (r) => {
      const v = r[field!];
      return Array.isArray(v) ? v.some((x) => String(x).toLowerCase().includes(needle)) : String(v ?? '').toLowerCase().includes(needle);
    };
  }
  const m = /^([A-Za-z0-9_]+)\s+(eq|ne|gt|ge|lt|le)\s+(.+)$/i.exec(clause);
  if (!m) throw new QueryError(400, `Unsupported $filter clause: ${clause}`);
  const [, field, opRaw, raw] = m;
  checkField(field!);
  const value = parseValue(raw!);
  const op = opRaw!.toLowerCase();
  return (r) => {
    const v = r[field!];
    if (op === 'eq') return Array.isArray(v) ? v.includes(value) : (v ?? null) === value;
    if (op === 'ne') return Array.isArray(v) ? !v.includes(value) : (v ?? null) !== value;
    if (v == null || value == null) return false;
    const c = compare(v, value);
    return op === 'gt' ? c > 0 : op === 'ge' ? c >= 0 : op === 'lt' ? c < 0 : c <= 0;
  };
}
