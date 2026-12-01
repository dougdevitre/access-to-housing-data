/**
 * Turns validator issues into concrete edits ("fix in place").
 * Only changes that can't change meaning are marked "safe" for "apply all".
 */
import type { SchemaIndex } from './schema-index.js';
import type { DataRecord } from './types.js';
import type { Issue } from './validate.js';

export interface FixPlan {
  /** Short plain-language description of the change. */
  label: string;
  /** Safe to include in "apply all" (case, spelling to a listed choice, number formatting). */
  safe: boolean;
  apply: (record: DataRecord) => DataRecord;
}

/** Parses "$450,000", "450k", "1.2M", " 1,200 " into numbers. Returns null if unsure. */
export function parseLooseNumber(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (typeof raw !== 'string') return null;
  const m = /^\s*\$?\s*(-?[\d,]*\.?\d+)\s*([kKmM])?\s*$/.exec(raw);
  if (!m) return null;
  const n = Number(m[1]!.replace(/,/g, ''));
  if (!Number.isFinite(n)) return null;
  const mult = m[2] ? (m[2].toLowerCase() === 'k' ? 1_000 : 1_000_000) : 1;
  return n * mult;
}

/** Converts US-style dates (3/1/2026, 03-01-2026) to 2026-03-01. Returns null if unsure. */
export function parseUsDate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const m = /^\s*(\d{1,2})[/-](\d{1,2})[/-](\d{4})\s*$/.exec(raw);
  if (!m) return null;
  const [, mo, d, y] = m;
  const iso = `${y}-${mo!.padStart(2, '0')}-${d!.padStart(2, '0')}`;
  const t = new Date(`${iso}T00:00:00Z`);
  return t.getUTCMonth() + 1 === Number(mo) && t.getUTCDate() === Number(d) ? iso : null;
}

const replaceIn = (v: unknown, from: unknown, to: string): unknown =>
  Array.isArray(v) ? v.map((x) => (x === from ? to : x)) : typeof v === 'string' && v.includes(',') ? v.split(',').map((x) => x.trim()).map((x) => (x === from ? to : x)) : to;

/** Works out the fix for one issue, if there is one. */
export function planFix(index: SchemaIndex, resource: string, record: DataRecord, issue: Issue): FixPlan | null {
  const { field, suggestion, code } = issue;
  const current = record[field];

  if ((code === 'FIELD_NAME_CASE' || code === 'UNKNOWN_FIELD') && suggestion && !(suggestion in record)) {
    return {
      label: `Rename column "${field}" to "${suggestion}"`,
      safe: code === 'FIELD_NAME_CASE',
      apply: (r) => {
        const out: DataRecord = {};
        for (const [k, v] of Object.entries(r)) out[k === field ? suggestion : k] = v;
        return out;
      },
    };
  }

  if ((code === 'LOOKUP_CASE' || code === 'LOOKUP_NOT_ALLOWED' || code === 'LOOKUP_NONSTANDARD') && suggestion) {
    const bad = /"([^"]+)"/.exec(issue.message)?.[1];
    return {
      label: `Change "${bad ?? current}" to "${suggestion}"`,
      safe: code === 'LOOKUP_CASE',
      apply: (r) => ({ ...r, [field]: replaceIn(r[field], bad ?? current, suggestion) }),
    };
  }

  if (code === 'MULTI_AS_STRING' && typeof current === 'string') {
    return {
      label: 'Split into a list of choices',
      safe: true,
      apply: (r) => ({ ...r, [field]: String(r[field]).split(',').map((s) => s.trim()).filter(Boolean) }),
    };
  }

  const def = index.field(resource, field) ?? index.fieldLoose(resource, field);
  if (code === 'TYPE_MISMATCH' && def?.type === 'Number') {
    const n = parseLooseNumber(current);
    if (n !== null) return { label: `Change "${current}" to ${n}`, safe: true, apply: (r) => ({ ...r, [field]: n }) };
  }
  if (code === 'TYPE_MISMATCH' && def?.type === 'Boolean' && typeof current === 'string') {
    const b = /^(true|yes|y|1)$/i.test(current.trim()) ? true : /^(false|no|n|0)$/i.test(current.trim()) ? false : null;
    if (b !== null) return { label: `Change "${current}" to ${b ? 'Yes (true)' : 'No (false)'}`, safe: true, apply: (r) => ({ ...r, [field]: b }) };
  }
  if (code === 'INVALID_DATE') {
    const d = parseUsDate(current);
    if (d) return { label: `Change "${current}" to ${d}`, safe: false, apply: (r) => ({ ...r, [field]: d }) };
  }
  if (code === 'TOO_MANY_DECIMALS' && typeof current === 'number') {
    const places = def?.precision ?? 0;
    const rounded = Math.round(current * 10 ** places) / 10 ** places;
    return { label: `Round to ${rounded}`, safe: false, apply: (r) => ({ ...r, [field]: rounded }) };
  }
  return null;
}

/** Applies every safe fix. Returns the new records and how many changes were made. */
export function applySafeFixes(index: SchemaIndex, resource: string, records: DataRecord[], issues: Issue[]): { records: DataRecord[]; applied: number } {
  const out = records.map((r) => ({ ...r }));
  let applied = 0;
  // Apply renames last so earlier field-based fixes still find their field.
  const ordered = [...issues].sort((a, b) => Number(a.code === 'FIELD_NAME_CASE') - Number(b.code === 'FIELD_NAME_CASE'));
  for (const issue of ordered) {
    const rec = out[issue.recordIndex];
    if (!rec) continue;
    const plan = planFix(index, resource, rec, issue);
    if (plan?.safe) {
      out[issue.recordIndex] = plan.apply(rec);
      applied++;
    }
  }
  return { records: out, applied };
}
