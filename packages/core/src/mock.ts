import { PROPERTY_TYPE_CODES, SchemaIndex, isActive } from './schema-index.js';
import { KEY_PROPERTY_FIELDS } from './score.js';
import type { DataRecord, FieldDef } from './types.js';

export interface MockOptions {
  /** Number of records. Default 10, max 10,000. */
  count?: number;
  /** Same seed → same output. Default 42. */
  seed?: number;
  /** Share (0–1) of optional fields to fill. Default 0.3. */
  fillRate?: number;
  /** Property only: a PropertyType lookup value such as "Residential". Random if omitted. */
  propertyType?: string;
}

/** All generated data is fictional: example.com emails, 555-01xx phone numbers, invented places and people. */
export function generateMockRecords(index: SchemaIndex, resource: string, opts: MockOptions = {}): DataRecord[] {
  if (!index.hasResource(resource)) throw new Error(`Unknown resource "${resource}"`);
  const count = Math.max(0, Math.min(10_000, Math.floor(opts.count ?? 10)));
  const fillRate = Math.max(0, Math.min(1, opts.fillRate ?? 0.3));
  const rng = mulberry32(opts.seed ?? 42);
  const fields = index.fieldsFor(resource).filter((f) => f.type !== 'Resource' && f.type !== 'Collection' && !f.extension);
  const keyField = index.keyField(resource)?.name;
  const required = new Set<string>(resource === 'Property' ? KEY_PROPERTY_FIELDS : keyField ? [keyField] : []);

  const out: DataRecord[] = [];
  for (let i = 0; i < count; i++) {
    const rec: DataRecord = {};
    let code: string | null = null;
    if (resource === 'Property') {
      const types = index.lookup('PropertyType').filter((v) => PROPERTY_TYPE_CODES[v.value] && v.value !== 'Commercial Real Estate');
      const pt = opts.propertyType ?? pick(rng, types)?.value ?? 'Residential';
      rec.PropertyType = pt;
      code = PROPERTY_TYPE_CODES[pt] ?? null;
    }
    for (const f of fields) {
      if (f.name in rec) continue;
      if (code && f.propertyTypes.length && !f.propertyTypes.includes(code)) continue;
      if (!required.has(f.name) && rng() > fillRate) continue;
      const v = mockValue(index, f, rng, i);
      if (v !== undefined) rec[f.name] = v;
    }
    out.push(rec);
  }
  return out;
}

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rng: Rng, arr: readonly T[]): T | undefined => arr[Math.floor(rng() * arr.length)];
const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

const CITIES = ['Cedar Hollow', 'Lakeside Falls', 'Riverbend', 'Maple Crossing', 'Harbor Point', 'Willow Glen', 'Stonebridge', 'Pine Valley'];
const STREETS = ['Juniper', 'Larkspur', 'Bluebird', 'Hawthorn', 'Meadowlark', 'Copperfield', 'Sycamore', 'Briar Patch'];
const SUFFIXES = ['St', 'Ave', 'Ln', 'Dr', 'Ct', 'Way'];
const FIRST = ['Avery', 'Jordan', 'Morgan', 'Riley', 'Casey', 'Quinn', 'Parker', 'Rowan'];
const LAST = ['Example', 'Sample', 'Testwell', 'Demo', 'Mockford', 'Placeholder', 'Fictiv', 'Notreal'];
const REMARKS = [
  'Bright, updated home with an open floor plan, a renovated kitchen and a fenced backyard.',
  'Well-maintained property close to parks and shopping, with a two-car garage and new windows.',
  'Spacious layout with hardwood floors, a finished basement and an energy-efficient furnace.',
];

function mockValue(index: SchemaIndex, f: FieldDef, rng: Rng, i: number): unknown {
  const lookups = index.lookup(f.lookupName).filter((v) => isActive(v.status));
  switch (f.type) {
    case 'String List, Single':
      return lookups.length ? pick(rng, lookups)!.value : fitString(f, mockString(f, rng, i));
    case 'String List, Multi': {
      if (!lookups.length) return undefined;
      const n = Math.min(lookups.length, int(rng, 1, 3));
      const set = new Set<string>();
      while (set.size < n) set.add(pick(rng, lookups)!.value);
      return [...set];
    }
    case 'Boolean':
      return rng() < 0.5;
    case 'Date':
      return randomDate(rng).slice(0, 10);
    case 'Timestamp':
      return randomDate(rng);
    case 'Number':
      return mockNumber(f, rng);
    case 'String':
      return lookups.length ? pick(rng, lookups)!.value : fitString(f, mockString(f, rng, i));
    default:
      return undefined;
  }
}

function randomDate(rng: Rng): string {
  const start = Date.UTC(2025, 0, 1);
  const end = Date.UTC(2026, 5, 30);
  return new Date(start + Math.floor(rng() * (end - start) / 1000) * 1000).toISOString().replace('.000Z', 'Z');
}

function mockNumber(f: FieldDef, rng: Rng): number {
  const n = f.name;
  const decimals = f.precision ?? 0;
  let v: number;
  if (n === 'ListPrice' || n === 'OriginalListPrice' || n === 'ClosePrice') v = int(rng, 120, 1200) * 1000;
  else if (/Latitude/.test(n)) v = 25 + rng() * 23;
  else if (/Longitude/.test(n)) v = -124 + rng() * 54;
  else if (/YearBuilt|Year$/.test(n)) v = int(rng, 1900, 2025);
  else if (/PhotosCount/.test(n)) v = int(rng, 5, 40);
  else if (/Bedrooms|Bathrooms|Stories|Levels|Fireplaces|Garage|Carport|Parking|Rooms|Units/.test(n)) v = int(rng, 0, 6);
  else if (/Fee|Dues/.test(n)) v = int(rng, 2, 60) * 10;
  else if (/^Tax|Tax(Annual|Assessed)/.test(n)) v = int(rng, 6, 120) * 100;
  else if (/Price|Amount|Rent|Income|Expense|Cost|Value|Deposit|Assessment/.test(n)) v = int(rng, 50, 9000);
  else if (/Area|Size|SquareFeet|Footage/.test(n)) v = int(rng, 400, 5000);
  else if (/Days|Dom|Cdom/.test(n)) v = int(rng, 0, 180);
  else if (/Percent|Rate|Ratio/.test(n)) v = rng() * 100;
  else v = int(rng, 1, 100);
  v = round(v, decimals);
  // Keep within the suggested total digits.
  if (f.maxLength) {
    const maxInt = 10 ** Math.max(1, f.maxLength - decimals) - 1;
    if (Math.abs(v) > maxInt) v = round(rng() * Math.min(maxInt, 99), decimals);
  }
  return v;
}

function round(v: number, d: number): number {
  const m = 10 ** d;
  return Math.round(v * m) / m;
}

function mockString(f: FieldDef, rng: Rng, i: number): string {
  const n = f.name;
  if (/Key$|KeyNumeric$/.test(n)) return hex(rng, 16);
  if (n === 'ListingId') return `SAMPLE${String(100000 + i)}`;
  if (/Id$|ID$|Mls?Id/.test(n)) return `SAMPLE-${hex(rng, 8)}`;
  if (/Email/.test(n)) return `user${int(rng, 1, 9999)}@example.com`;
  if (/Phone|Fax|Mobile/.test(n)) return `555-555-01${String(int(rng, 0, 99)).padStart(2, '0')}`;
  if (/URL|Url|Website/.test(n)) return `https://example.com/${n.toLowerCase()}/${hex(rng, 6)}`;
  if (/City$/.test(n)) return pick(rng, CITIES)!;
  if (n === 'StreetName') return pick(rng, STREETS)!;
  if (n === 'StreetNumber') return String(int(rng, 100, 9999));
  if (/PostalCode$/.test(n)) return String(int(rng, 10000, 99999));
  if (/FirstName$/.test(n)) return pick(rng, FIRST)!;
  if (/LastName$/.test(n)) return pick(rng, LAST)!;
  if (/FullName$|Name$/.test(n)) return `${pick(rng, FIRST)} ${pick(rng, LAST)}`;
  if (/UnparsedAddress/.test(n)) return `${int(rng, 100, 9999)} ${pick(rng, STREETS)} ${pick(rng, SUFFIXES)}`;
  if (/Remarks|Description/.test(n)) return pick(rng, REMARKS)!;
  return `Sample ${f.displayName ?? n}`;
}

function hex(rng: Rng, len: number): string {
  let s = '';
  for (let i = 0; i < len; i++) s += Math.floor(rng() * 16).toString(16);
  return s;
}

function fitString(f: FieldDef, s: string): string {
  return f.maxLength && s.length > f.maxLength ? s.slice(0, f.maxLength) : s;
}
