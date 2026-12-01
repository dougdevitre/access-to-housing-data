import { parseCsv, toCsv, type DataRecord } from '@access-to-housing-data/core';
import { download } from './util';

export const MAX_BYTES = 25 * 1024 * 1024;
export const ACCEPT = '.csv,.xlsx,.json,text/csv,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export type FileKind = 'csv' | 'xlsx' | 'json';

export interface LoadedTable {
  name: string;
  kind: FileKind;
  records: DataRecord[];
  /** True when values arrived as text (CSV) and should be converted to each field's type. */
  textValues: boolean;
}

/** Reads a CSV, Excel (.xlsx, first sheet) or JSON file into records. Nothing is uploaded. */
export async function readTableFile(file: File): Promise<LoadedTable> {
  if (file.size > MAX_BYTES) throw new Error('This file is over 25 MB. Split it into smaller files.');
  const name = file.name;
  if (/\.xlsx$/i.test(name) || file.type.includes('spreadsheetml')) {
    const { readSheet } = await import('read-excel-file/browser');
    const rows = (await readSheet(file)) as unknown[][];
    const [header, ...body] = rows.filter((r) => r.some((c) => c !== null && c !== ''));
    if (!header) throw new Error('The first sheet is empty.');
    const keys = header.map((h) => String(h ?? '').trim());
    const records = body.map((r) =>
      Object.fromEntries(
        keys
          .map((k, i) => [k, cell(r[i])] as const)
          .filter(([k, v]) => k && v !== undefined),
      ),
    );
    return { name, kind: 'xlsx', records, textValues: true };
  }
  const text = await file.text();
  return parseText(name, text);
}

/** Parses pasted or loaded text as JSON (array, object or { value: [...] }) or CSV. */
export function parseText(name: string, text: string): LoadedTable {
  const t = text.trimStart();
  if (t.startsWith('[') || t.startsWith('{')) {
    const json: unknown = JSON.parse(text);
    const records = Array.isArray(json)
      ? json
      : json && typeof json === 'object' && Array.isArray((json as { value?: unknown }).value)
        ? (json as { value: unknown[] }).value
        : [json];
    return { name, kind: 'json', records: records as DataRecord[], textValues: false };
  }
  return { name, kind: 'csv', records: parseCsv(text), textValues: true };
}

function cell(v: unknown): unknown {
  if (v === null || v === undefined || v === '') return undefined;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return String(v);
}

/** Excel-friendly cell value: arrays joined, objects as JSON, formula-looking text neutralized. */
function excelValue(v: unknown): string | number | boolean | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  const s = Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
}

export async function downloadXlsx(fileName: string, records: DataRecord[]): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const cols = [...new Set(records.flatMap((r) => Object.keys(r)))];
  const data = [
    cols.map((c) => ({ value: c, fontWeight: 'bold' as const })),
    ...records.map((r) => cols.map((c) => ({ value: excelValue(r[c]) }))),
  ];
  const blob = await writeXlsxFile(data as never).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Downloads records in the chosen format. */
export async function downloadTable(baseName: string, records: DataRecord[], kind: FileKind): Promise<void> {
  if (kind === 'xlsx') return downloadXlsx(`${baseName}.xlsx`, records);
  if (kind === 'json') return download(`${baseName}.json`, JSON.stringify(records, null, 2), 'application/json');
  return download(`${baseName}.csv`, toCsv(records), 'text/csv');
}
