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

/** Plain-language names for issue severities. */
const SEVERITY_LABEL: Record<Severity, string> = { error: 'Must fix', warning: 'Should fix', info: 'FYI' };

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
    () =>
      data
        ? validateRecords(index, resource, data.records, {
            coerceStrings: data.fromCsv,
            affordability: data.records.some((r) => r && typeof r === 'object' && Object.keys(r).some((k) => k.startsWith('AH_'))),
          })
        : [],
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
        <h2 className="panel-title">Your file</h2>
        <label className="field">
          What the file contains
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
          <strong>Drag your file here</strong>
          <span className="muted small">or click to choose a CSV or JSON file · it stays on your computer</span>
        </label>
        <label className="field">
          Or paste spreadsheet rows (CSV) here
          <textarea rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'ListPrice,PropertyType,City\n350000,Residential,Springfield'} />
        </label>
        <div className="row">
          <button className="btn" disabled={!paste.trim()} onClick={() => load('pasted data', paste)}>
            Check pasted rows
          </button>
          <button className="btn link" onClick={loadSample}>
            Try a sample
          </button>
        </div>
        <p className="muted small">
          <strong>Must fix</strong> will likely break things when you import the file. <strong>Should fix</strong> works but
          may cause problems in other systems. <strong>FYI</strong> is just for your information.
        </p>
      </aside>

      <section className="panel output">
        {error && <div className="notice error">{error}</div>}
        {!data && !error && (
          <div className="empty">
            <h2>Check your listings</h2>
            <p className="muted">Upload a file, or click "Try a sample" on the left, to see what needs fixing and a score for each listing.</p>
          </div>
        )}
        {data && (
          <>
            <div className="stats">
              <Stat label="Listings checked" value={data.records.length} />
              <Stat label="Must fix" value={counts.error} tone={counts.error ? 'bad' : 'good'} />
              <Stat label="Should fix" value={counts.warning} tone={counts.warning ? 'warn' : 'good'} />
              <Stat label="FYI" value={counts.info} />
              {avg !== null && <Stat label="Average score" value={`${avg}/100`} tone={avg >= 80 ? 'good' : avg >= 60 ? 'warn' : 'bad'} />}
            </div>

            <div className="output-head">
              <div className="seg compact" role="radiogroup" aria-label="Filter by severity">
                {(['all', 'error', 'warning', 'info'] as const).map((s) => (
                  <label key={s} className={severity === s ? 'seg-item active' : 'seg-item'}>
                    <input type="radio" name="sev" checked={severity === s} onChange={() => setSeverity(s)} />
                    {s === 'all' ? `All (${issues.length})` : `${SEVERITY_LABEL[s]} (${counts[s]})`}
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
                Download problem list
              </button>
            </div>

            {shown.length ? (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Type</th>
                      <th>Field</th>
                      <th>What's wrong</th>
                      <th>How to fix it</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.slice(0, 1000).map((i, n) => (
                      <tr key={n}>
                        <td className="num">{i.recordIndex >= 0 ? i.recordIndex + 1 : '—'}</td>
                        <td>
                          <span className={`pill ${i.severity}`}>{SEVERITY_LABEL[i.severity]}</span>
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
              <div className="notice good">Nothing to fix here.</div>
            )}

            <h3>Score for each listing</h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Score</th>
                    <th className="num">Key details filled</th>
                    <th>Still missing</th>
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
