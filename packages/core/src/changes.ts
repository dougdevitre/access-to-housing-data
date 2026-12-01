import type { ChangeRecord } from './types.js';

export interface ChangeFilter {
  resource?: string;
  changeType?: string;
  elementType?: string;
  /** Inclusive, YYYY-MM-DD. */
  from?: string;
  to?: string;
  query?: string;
}

export function filterChanges(changes: ChangeRecord[], f: ChangeFilter = {}): ChangeRecord[] {
  const q = f.query?.trim().toLowerCase();
  return changes
    .filter(
      (c) =>
        (!f.resource || c.resource === f.resource) &&
        (!f.changeType || c.changeType === f.changeType) &&
        (!f.elementType || c.elementType === f.elementType) &&
        (!f.from || (c.voteDate ?? '') >= f.from) &&
        (!f.to || (c.voteDate ?? '9999') <= f.to) &&
        (!q || [c.resource, c.field, c.lookupValue, c.attribute, c.details].some((v) => v?.toLowerCase().includes(q))),
    )
    .sort((a, b) => (b.voteDate ?? '').localeCompare(a.voteDate ?? ''));
}

export interface ChangeSummary {
  total: number;
  byType: Record<string, number>;
  byElement: Record<string, number>;
  byResource: Array<[string, number]>;
  byMonth: Array<[string, number]>;
}

export function summarizeChanges(changes: ChangeRecord[]): ChangeSummary {
  const count = (key: (c: ChangeRecord) => string | null) => {
    const m = new Map<string, number>();
    for (const c of changes) {
      const k = key(c) ?? 'Unknown';
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  };
  return {
    total: changes.length,
    byType: Object.fromEntries(count((c) => c.changeType)),
    byElement: Object.fromEntries(count((c) => c.elementType)),
    byResource: [...count((c) => c.resource)].sort((a, b) => b[1] - a[1]),
    byMonth: [...count((c) => c.voteDate?.slice(0, 7) ?? null)].sort((a, b) => a[0].localeCompare(b[0])),
  };
}

/** A short plain-English line for one change. */
export function describeChange(c: ChangeRecord): string {
  const target = [c.resource, c.field, c.lookupValue && `"${c.lookupValue}"`].filter(Boolean).join(' › ');
  const what = c.changeType === 'Modification' && c.attribute ? `${c.attribute} changed` : (c.changeType ?? 'Change');
  return `${what}: ${c.elementType ?? 'Element'} ${target}`.trim();
}
