import { useMemo, useState } from 'react';
import { PROPERTY_TYPE_CODES, generateMockRecords, toCsv, type DataRecord, type SchemaIndex } from '@access-to-housing-data/core';
import { download } from '../util';
import { downloadTable } from '../files';

export function MockData({ index }: { index: SchemaIndex }) {
  const [resource, setResource] = useState('Property');
  const [count, setCount] = useState(25);
  const [seed, setSeed] = useState(42);
  const [fill, setFill] = useState(30);
  const [propertyType, setPropertyType] = useState('');
  const [records, setRecords] = useState<DataRecord[]>(() => generateMockRecords(index, 'Property', { count: 25, seed: 42 }));

  const types = index.lookup('PropertyType').filter((v) => PROPERTY_TYPE_CODES[v.value] && v.value !== 'Commercial Real Estate');

  const generate = () =>
    setRecords(
      generateMockRecords(index, resource, {
        count,
        seed,
        fillRate: fill / 100,
        propertyType: resource === 'Property' && propertyType ? propertyType : undefined,
      }),
    );

  const columns = useMemo(() => {
    const freq = new Map<string, number>();
    for (const r of records) for (const k of Object.keys(r)) freq.set(k, (freq.get(k) ?? 0) + 1);
    return [...freq].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  }, [records]);
  const previewCols = columns.slice(0, 8);
  const base = `${resource.toLowerCase()}-mock-${seed}`;

  return (
    <div className="two-col">
      <aside className="panel controls">
        <h2 className="panel-title">Settings</h2>
        <label className="field">
          What to create
          <select value={resource} onChange={(e) => setResource(e.target.value)}>
            {index.resourceNames.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        {resource === 'Property' && (
          <label className="field">
            Property type
            <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
              <option value="">Mixed</option>
              {types.map((t) => (
                <option key={t.value}>{t.value}</option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          Records
          <input type="number" min={1} max={10000} value={count} onChange={(e) => setCount(Math.max(1, Math.min(10000, Number(e.target.value) || 1)))} />
        </label>
        <label className="field">
          Seed number <span className="muted small">use the same number to get the same data again</span>
          <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} />
        </label>
        <label className="field">
          How much detail: {fill}%
          <input type="range" min={0} max={100} value={fill} onChange={(e) => setFill(Number(e.target.value))} />
        </label>
        <button className="btn primary block" onClick={generate}>
          Generate
        </button>
        <p className="muted small">
          All values are fictional: example.com emails, 555-01xx phone numbers, invented names and places. Every record passes the
          validator.
        </p>
      </aside>

      <section className="panel output">
        <div className="output-head">
          <div>
            <strong>{records.length.toLocaleString()} records</strong>{' '}
            <span className="muted small">{columns.length} fields used</span>
          </div>
          <div className="row">
            <button className="btn" disabled={!records.length} onClick={() => void downloadTable(base, records, 'xlsx')}>
              Excel
            </button>
            <button className="btn" disabled={!records.length} onClick={() => download(`${base}.csv`, toCsv(records), 'text/csv')}>
              CSV
            </button>
            <button
              className="btn primary"
              disabled={!records.length}
              onClick={() => download(`${base}.json`, JSON.stringify(records, null, 2), 'application/json')}
            >
              JSON
            </button>
          </div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                {previewCols.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {records.slice(0, 50).map((r, i) => (
                <tr key={i}>
                  {previewCols.map((c) => (
                    <td key={c}>{fmt(r[c])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <details>
          <summary>First record as JSON</summary>
          <pre className="code small">{JSON.stringify(records[0] ?? {}, null, 2)}</pre>
        </details>
      </section>
    </div>
  );
}

function fmt(v: unknown): string {
  if (v === undefined || v === null) return '';
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'number') return v.toLocaleString();
  return String(v);
}
