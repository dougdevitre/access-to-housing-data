import { useMemo, useState } from 'react';
import {
  generateMockRecords,
  parseCsv,
  scoreCompleteness,
  toCsv,
  validateRecords,
  type DataRecord,
  type Issue,
  type SchemaIndex,
  type Severity,
} from '@access-to-housing-data/core';
import { download } from '../util';

const MAX_BYTES = 25 * 1024 * 1024;

interface Loaded {
  name: string;
  records: unknown[];
  fromCsv: boolean;
}

function parse(name: string, text: string): Loaded {
  if (/\.csv$/i.test(name) || (!text.trimStart().startsWith('[') && !text.trimStart().startsWith('{'))) {
    return { name, records: parseCsv(text), fromCsv: true };
  }
  const json: unknown = JSON.parse(text);
  const records = Array.isArray(json)
    ? json
    : json && typeof json === 'object' && Array.isArray((json as { value?: unknown }).value)
      ? (json as { value: unknown[] }).value
      : [json];
  return { name, records, fromCsv: false };
}

export function Validator({ index }: { index: SchemaIndex }) {
  const [resource, setResource] = useState('Property');
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paste, setPaste] = useState('');
  const [severity, setSeverity] = useState<Severity | 'all'>('all');
  const [dragging, setDragging] = useState(false);

  const load = (name: string, text: string) => {
    try {
      setError(null);
      setData(parse(name, text));
    } catch (e) {
      setData(null);
      setError(`Could not read ${name}: ${(e as Error).message}`);
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BYTES) return setError('That file is over 25 MB. Split it or use the command-line tool.');
    load(file.name, await file.text());
  };

  const issues = useMemo<Issue[]>(
    () => (data ? validateRecords(index, resource, data.records, { coerceStrings: data.fromCsv }) : []),
    [index, resource, data],
  );
  const scores = useMemo(
    () =>
      data
        ? data.records.map((r) => (r && typeof r === 'object' && !Array.isArray(r) ? scoreCompleteness(index, resource, r as DataRecord) : null))
        : [],
    [index, resource, data],
  );

  const counts = { error: 0, warning: 0, info: 0 };
  for (const i of issues) counts[i.severity]++;
  const shown = severity === 'all' ? issues : issues.filter((i) => i.severity === severity);
  const valid = scores.filter((s): s is NonNullable<typeof s> => !!s);
  const avg = valid.length ? Math.round(valid.reduce((a, s) => a + s.score, 0) / valid.length) : null;

  const loadSample = () => {
    const recs = generateMockRecords(index, 'Property', { count: 5, seed: 7 });
    // Introduce realistic mistakes so the sample shows what the validator catches.
    Object.assign(recs[0]!, { ListPrice: '$450k', listprice: 1 });
    Object.assign(recs[1]!, { PropertyType: 'residential', ModificationTimestamp: '2026-03-01 10:00' });
    Object.assign(recs[2]!, { StandardStatus: 'Actve', Bedrooms: 3 });
    delete recs[3]!.PublicRemarks;
    setResource('Property');
    load('sample-with-mistakes.json', JSON.stringify(recs));
  };

  return (
    <div className="two-col">
      <aside className="panel controls">
        <h2 className="panel-title">Input</h2>
        <label className="field">
          Resource
          <select value={resource} onChange={(e) => setResource(e.target.value)}>
            {index.resourceNames.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label
          className={dragging ? 'drop active' : 'drop'}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void onFile(e.dataTransfer.files[0]);
          }}
        >
          <input type="file" accept=".json,.csv,application/json,text/csv" onChange={(e) => void onFile(e.target.files?.[0])} />
          <strong>Drop a JSON or CSV file</strong>
          <span className="muted small">or click to choose · stays in your browser</span>
        </label>
        <label className="field">
          Or paste JSON / CSV
          <textarea rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder='[{"ListPrice": 350000, "PropertyType": "Residential"}]' />
        </label>
        <div className="row">
          <button className="btn" disabled={!paste.trim()} onClick={() => load('pasted data', paste)}>
            Validate pasted
          </button>
          <button className="btn link" onClick={loadSample}>
            Try a sample
          </button>
        </div>
        <p className="muted small">
          Checks types, dates, suggested lengths and lookup values. Local (non-standard) fields and values are allowed by the
          standard, so they are reported as info or warnings, not errors.
        </p>
      </aside>

      <section className="panel output">
        {error && <div className="notice error">{error}</div>}
        {!data && !error && (
          <div className="empty">
            <h2>Validate listing data</h2>
            <p className="muted">Upload a file or try the sample to see errors, suggested fixes and a completeness score for each record.</p>
          </div>
        )}
        {data && (
          <>
            <div className="stats">
              <Stat label="Records" value={data.records.length} />
              <Stat label="Errors" value={counts.error} tone={counts.error ? 'bad' : 'good'} />
              <Stat label="Warnings" value={counts.warning} tone={counts.warning ? 'warn' : 'good'} />
              <Stat label="Info" value={counts.info} />
              {avg !== null && <Stat label="Avg. completeness" value={`${avg}/100`} tone={avg >= 80 ? 'good' : avg >= 60 ? 'warn' : 'bad'} />}
            </div>

            <div className="output-head">
              <div className="seg compact" role="radiogroup" aria-label="Filter by severity">
                {(['all', 'error', 'warning', 'info'] as const).map((s) => (
                  <label key={s} className={severity === s ? 'seg-item active' : 'seg-item'}>
                    <input type="radio" name="sev" checked={severity === s} onChange={() => setSeverity(s)} />
                    {s === 'all' ? `All (${issues.length})` : `${{ error: 'Errors', warning: 'Warnings', info: 'Info' }[s]} (${counts[s]})`}
                  </label>
                ))}
              </div>
              <button
                className="btn"
                disabled={!issues.length}
                onClick={() =>
                  download(
                    `${data.name.replace(/\.[^.]+$/, '')}-issues.csv`,
                    toCsv(issues.map((i) => ({ record: i.recordIndex + 1, ...i, recordIndex: undefined }))),
                    'text/csv',
                  )
                }
              >
                Export issues
              </button>
            </div>

            {shown.length ? (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Severity</th>
                      <th>Field</th>
                      <th>Problem</th>
                      <th>Suggested fix</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.slice(0, 1000).map((i, n) => (
                      <tr key={n}>
                        <td className="num">{i.recordIndex >= 0 ? i.recordIndex + 1 : '—'}</td>
                        <td>
                          <span className={`pill ${i.severity}`}>{i.severity}</span>
                        </td>
                        <td>
                          <code>{i.field}</code>
                        </td>
                        <td className="small">{i.message}</td>
                        <td>{i.suggestion ? <code>{i.suggestion}</code> : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {shown.length > 1000 && <p className="muted small">Showing the first 1,000. Export for the full list.</p>}
              </div>
            ) : (
              <div className="notice good">No {severity === 'all' ? 'issues' : `${severity}s`} found.</div>
            )}

            <h3>Completeness by record</h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Score</th>
                    <th className="num">Key fields</th>
                    <th>Missing key fields</th>
                  </tr>
                </thead>
                <tbody>
                  {scores.slice(0, 200).map((s, n) => (
                    <tr key={n}>
                      <td className="num">{n + 1}</td>
                      <td>
                        {s ? (
                          <span className={`pill grade-${s.grade}`}>
                            {s.score} · {s.grade}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="num">{s ? `${s.keyFilled}/${s.keyTotal}` : ''}</td>
                      <td className="small">{s?.missingKeyFields.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: 'good' | 'warn' | 'bad' }) {
  return (
    <div className={`stat ${tone ?? ''}`}>
      <div className="stat-value">{typeof value === 'number' ? value.toLocaleString() : value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
