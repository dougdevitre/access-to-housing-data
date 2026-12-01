import { SchemaIndex, isActive } from './schema-index.js';
import { checkAffordability } from './affordability.js';
import type { DataRecord, FieldDef, LookupValue } from './types.js';

export type Severity = 'error' | 'warning' | 'info';

export type IssueCode =
  | 'UNKNOWN_RESOURCE'
  | 'NOT_AN_OBJECT'
  | 'UNKNOWN_FIELD'
  | 'FIELD_NAME_CASE'
  | 'INACTIVE_FIELD'
  | 'TYPE_MISMATCH'
  | 'TOO_LONG'
  | 'TOO_MANY_DIGITS'
  | 'TOO_MANY_DECIMALS'
  | 'INVALID_DATE'
  | 'INVALID_TIMESTAMP'
  | 'LOOKUP_NOT_ALLOWED'
  | 'LOOKUP_NONSTANDARD'
  | 'LOOKUP_CASE'
  | 'MULTI_AS_STRING'
  | 'AFFORDABILITY';

export interface Issue {
  recordIndex: number;
  field: string;
  severity: Severity;
  code: IssueCode;
  message: string;
  suggestion?: string;
}

export interface ValidateOptions {
  /**
   * Treat string values as raw text (e.g. from CSV) and convert them to the field's
   * type before checking. Multi-value lookups are split on commas.
   */
  coerceStrings?: boolean;
  /** Report fields not in the dictionary. Local/custom fields are allowed by the standard, so default is 'info'. */
  unknownFieldSeverity?: Severity | 'off';
  /** Also run the affordability add-on's cross-field checks (Property only). */
  affordability?: boolean;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;

export function validateRecords(
  index: SchemaIndex,
  resource: string,
  records: unknown[],
  opts: ValidateOptions = {},
): Issue[] {
  if (!index.hasResource(resource)) {
    return [
      {
        recordIndex: -1,
        field: '',
        severity: 'error',
        code: 'UNKNOWN_RESOURCE',
        message: `"${resource}" isn't a category in the standard.`,
        suggestion: closest(resource, index.resourceNames),
      },
    ];
  }
  return records.flatMap((r, i) => {
    const base = validateRecord(index, resource, r, i, opts);
    if (opts.affordability && resource === 'Property' && r && typeof r === 'object' && !Array.isArray(r)) {
      const rec = opts.coerceStrings ? coerceRecord(index, resource, r as DataRecord) : (r as DataRecord);
      return [...base, ...checkAffordability(rec, i)];
    }
    return base;
  });
}

/** Converts a CSV-style record's text values to each field's type. */
export function coerceRecord(index: SchemaIndex, resource: string, record: DataRecord): DataRecord {
  const out: DataRecord = {};
  for (const [k, v] of Object.entries(record)) {
    const f = index.field(resource, k);
    out[k] = f && typeof v === 'string' && v.trim() !== '' ? coerce(f, v) : v;
  }
  return out;
}

export function validateRecord(
  index: SchemaIndex,
  resource: string,
  record: unknown,
  recordIndex = 0,
  opts: ValidateOptions = {},
): Issue[] {
  const issues: Issue[] = [];
  const push = (i: Omit<Issue, 'recordIndex'>) => issues.push({ recordIndex, ...i });

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    push({ field: '', severity: 'error', code: 'NOT_AN_OBJECT', message: 'Each row must be a set of column names and values.' });
    return issues;
  }

  const unknownSeverity = opts.unknownFieldSeverity ?? 'info';
  for (const [name, raw] of Object.entries(record as DataRecord)) {
    if (name.startsWith('@')) continue; // OData annotations such as @odata.id
    const field = index.field(resource, name);
    if (!field) {
      const loose = index.fieldLoose(resource, name);
      if (loose) {
        push({
          field: name,
          severity: 'warning',
          code: 'FIELD_NAME_CASE',
          message: `"${name}" looks like the standard column "${loose.name}". Rename it to match exactly.`,
          suggestion: loose.name,
        });
        checkValue(index, loose, raw, opts, (i) => push({ ...i, field: name }));
      } else if (unknownSeverity !== 'off') {
        push({
          field: name,
          severity: unknownSeverity,
          code: 'UNKNOWN_FIELD',
          message: `"${name}" isn't a standard column name. That's allowed, but other systems may ignore it.`,
          suggestion: suggestField(index, resource, name),
        });
      }
      continue;
    }
    if (!isActive(field.status)) {
      push({ field: name, severity: 'warning', code: 'INACTIVE_FIELD', message: `"${name}" is no longer used in the standard (status: ${field.status}).` });
    }
    checkValue(index, field, raw, opts, (i) => push({ ...i, field: name }));
  }
  return issues;
}

function isEmpty(v: unknown): boolean {
  return v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
}

type Emit = (i: Omit<Issue, 'recordIndex' | 'field'>) => void;

function checkValue(index: SchemaIndex, f: FieldDef, raw: unknown, opts: ValidateOptions, emit: Emit): void {
  if (isEmpty(raw)) return;
  const value = opts.coerceStrings && typeof raw === 'string' ? coerce(f, raw) : raw;

  switch (f.type) {
    case 'String': {
      if (typeof value !== 'string') return mismatch(emit, f, value, 'text');
      if (f.maxLength && value.length > f.maxLength) {
        emit({
          severity: 'warning',
          code: 'TOO_LONG',
          message: `This is ${value.length} characters long. The recommended limit is ${f.maxLength}.`,
        });
      }
      return;
    }
    case 'Number':
      return checkNumber(f, value, emit);
    case 'Boolean':
      if (typeof value !== 'boolean') mismatch(emit, f, value, 'true or false (yes or no)');
      return;
    case 'Date':
      if (typeof value !== 'string' || !isValidDate(value)) {
        emit({ severity: 'error', code: 'INVALID_DATE', message: `Dates must look like 2026-01-31 (year-month-day). This one is ${show(value)}.` });
      }
      return;
    case 'Timestamp':
      if (typeof value !== 'string' || !ISO_TIMESTAMP.test(value) || Number.isNaN(Date.parse(value))) {
        emit({
          severity: 'error',
          code: 'INVALID_TIMESTAMP',
          message: `Date and time must look like 2026-01-31T14:30:00Z (date, the letter T, the time, then Z). This one is ${show(value)}.`,
        });
      }
      return;
    case 'String List, Single':
      if (typeof value !== 'string') return mismatch(emit, f, value, 'one choice from the allowed list');
      return checkLookup(index, f, value, emit);
    case 'String List, Multi': {
      let values: unknown[];
      if (Array.isArray(value)) values = value;
      else if (typeof value === 'string') {
        if (!opts.coerceStrings) {
          emit({
            severity: 'warning',
            code: 'MULTI_AS_STRING',
            message: 'This column can hold several choices. Send them as a list, not as one piece of text with commas.',
          });
        }
        values = value.split(',').map((s) => s.trim()).filter(Boolean);
      } else return mismatch(emit, f, value, 'a list of choices from the allowed list');
      for (const v of values) {
        if (typeof v !== 'string') mismatch(emit, f, v, 'choices written as text');
        else checkLookup(index, f, v, emit);
      }
      return;
    }
    case 'Resource':
      if (typeof value !== 'object' || Array.isArray(value)) mismatch(emit, f, value, `a ${f.sourceResource ?? 'related'} object`);
      return;
    case 'Collection':
      if (!Array.isArray(value)) mismatch(emit, f, value, `an array of ${f.sourceResource ?? 'related'} objects`);
      return;
    default:
      return;
  }
}

function checkNumber(f: FieldDef, value: unknown, emit: Emit): void {
  if (typeof value !== 'number' || !Number.isFinite(value)) return mismatch(emit, f, value, 'a number (no $ signs, letters or extra symbols)');
  const [intPart = '', decPart = ''] = Math.abs(value).toString().split('.');
  const decimals = decPart.length;
  const allowedDecimals = f.precision ?? 0;
  if (decimals > allowedDecimals) {
    emit({
      severity: 'warning',
      code: 'TOO_MANY_DECIMALS',
      message:
        allowedDecimals === 0
          ? `Should be a whole number (no decimals). This one is ${value}.`
          : `Has ${decimals} decimal places. The recommended limit is ${allowedDecimals}.`,
    });
  }
  if (f.maxLength && intPart.length + Math.min(decimals, allowedDecimals) > f.maxLength) {
    emit({
      severity: 'warning',
      code: 'TOO_MANY_DIGITS',
      message: `This number is longer than the recommended ${f.maxLength} digits.`,
    });
  }
}

function checkLookup(index: SchemaIndex, f: FieldDef, value: string, emit: Emit): void {
  const options = index.lookup(f.lookupName);
  if (options.length === 0) return; // "Open" lookups without enumerations accept any value
  if (options.some((o) => o.value === value || o.legacyValue === value)) return;

  const lower = value.toLowerCase();
  const ci = options.find((o) => o.value.toLowerCase() === lower || o.legacyValue?.toLowerCase() === lower);
  if (ci) {
    emit({ severity: 'warning', code: 'LOOKUP_CASE', message: `"${value}" has different capital letters than the standard choice.`, suggestion: ci.value });
    return;
  }
  const synonym = options.find((o) => o.synonyms.some((s) => s.toLowerCase() === lower));
  const suggestion = synonym?.value ?? closest(value, options.map((o: LookupValue) => o.value));
  const locked = /locked/i.test(f.lookupStatus ?? '');
  emit({
    severity: locked ? 'error' : 'warning',
    code: locked ? 'LOOKUP_NOT_ALLOWED' : 'LOOKUP_NONSTANDARD',
    message: locked
      ? `"${value}" isn't one of the allowed choices for this column.`
      : `"${value}" isn't one of the standard choices. Custom choices are allowed here, but other systems may not recognize it.`,
    suggestion,
  });
}

function mismatch(emit: Emit, f: FieldDef, value: unknown, expected: string): void {
  emit({ severity: 'error', code: 'TYPE_MISMATCH', message: `Should be ${expected}, but it is ${show(value)}.` });
}

function show(v: unknown): string {
  const s = typeof v === 'string' ? `"${v}"` : JSON.stringify(v);
  return s && s.length > 60 ? `${s.slice(0, 57)}...` : String(s);
}

function isValidDate(s: string): boolean {
  const m = ISO_DATE.exec(s);
  if (!m) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() + 1 === Number(m[2]) && d.getUTCDate() === Number(m[3]);
}

/** Converts raw text (e.g. a CSV cell) to the field's type. Leaves it as text if it can't. */
export function coerce(f: FieldDef, raw: string): unknown {
  const s = raw.trim();
  switch (f.type) {
    case 'Number': {
      const n = Number(s.replace(/,/g, ''));
      return s !== '' && Number.isFinite(n) ? n : raw;
    }
    case 'Boolean':
      if (/^(true|yes|y|1)$/i.test(s)) return true;
      if (/^(false|no|n|0)$/i.test(s)) return false;
      return raw;
    case 'String List, Multi':
      return s.split(',').map((x) => x.trim()).filter(Boolean);
    default:
      return raw;
  }
}

function suggestField(index: SchemaIndex, resource: string, name: string): string | undefined {
  const names = index.fieldsFor(resource).map((f) => f.name);
  const lower = name.toLowerCase();
  return (
    closest(name, names) ??
    (lower.length >= 4 ? names.filter((n) => n.toLowerCase().startsWith(lower)).sort((a, b) => a.length - b.length)[0] : undefined)
  );
}

/** Nearest candidate by edit distance, if reasonably close. */
export function closest(input: string, candidates: string[]): string | undefined {
  const a = input.toLowerCase();
  let best: string | undefined;
  let bestD = Infinity;
  for (const c of candidates) {
    const d = levenshtein(a, c.toLowerCase());
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best !== undefined && bestD <= Math.max(2, Math.floor(a.length / 4)) ? best : undefined;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length]!;
}
