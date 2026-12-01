import { useEffect, useMemo, useState } from 'react';
import { applyMapping, parseCsv, suggestMappings, toCsv, type DataRecord, type SchemaIndex } from '@access-to-housing-data/core';
import { download } from '../util';
import { FileDrop } from '../FileDrop';
import { downloadTable } from '../files';
import { useAudio } from '../audio/AudioProvider';

const REASON_LABEL: Record<string, string> = {
  exact: 'Exact match',
  case: 'Same name',
  normalized: 'Same name',
  alias: 'Common name',
  synonym: 'Known alternate name',
  'display-name': 'Same label',
  similar: 'Best guess, please check',
};

const SAMPLE = 'MLS #,Price,Beds,Baths,SqFt,Address,City,Zip,Year Built,Status,Remarks,Agent Email\n' +
  'SAMPLE1001,"425,000",3,2,1850,123 Juniper Ln,Cedar Hollow,10001,1998,Active,Bright updated home.,user1@example.com\n';

export function Mapper({ index }: { index: SchemaIndex }) {
  const [resource, setResource] = useState('Property');
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [name, setName] = useState('');
  const [overrides, setOverrides] = useState<Record<string, string | null>>({});
  const [error, setError] = useState<string | null>(null);

  const columns = useMemo(() => (rows[0] ? Object.keys(rows[0]) : []), [rows]);
  const suggestions = useMemo(() => suggestMappings(index, resource, columns), [index, resource, columns]);
  const mapping = useMemo(
    () => Object.fromEntries(suggestions.map((s) => [s.source, s.source in overrides ? overrides[s.source]! : s.target])),
    [suggestions, overrides],
  );
  const fieldNames = useMemo(() => index.fieldsFor(resource).map((f) => f.name).sort(), [index, resource]);
  const mapped = Object.values(mapping).filter(Boolean).length;
  const audio = useAudio();
  const hasGuess = suggestions.some((s) => s.reason === 'similar');
  useEffect(() => {
    if (hasGuess) audio.moment('map-guess');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasGuess]);

  const load = (fileName: string, text: string) => {
    try {
      const parsed = text.trimStart().startsWith('[')
        ? (JSON.parse(text) as DataRecord[]).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, String(v ?? '')])))
        : parseCsv(text);
      if (!parsed.length) throw new Error('No rows found');
      setRows(parsed);
      setName(fileName);
      setOverrides({});
      setError(null);
    } catch (e) {
      setError(`Could not read ${fileName}: ${(e as Error).message}`);
    }
  };

  const base = name.replace(/\.[^.]+$/, '') || 'mapped';
  const converted = () => applyMapping(rows, mapping);

  return (
    <div className="two-col">
      <aside className="panel controls">
        <h2 className="panel-title">Your file</h2>
        <label className="field">
          What the file contains
          <select value={resource} onChange={(e) => { setResource(e.target.value); setOverrides({}); }}>
            {index.resourceNames.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <FileDrop
          onLoad={(t) => {
            if (!t.records.length) return setError('No rows found');
            setRows(t.records.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v == null ? '' : String(v)]))));
            setName(t.name);
            setOverrides({});
            setError(null);
          }}
          onError={setError}
        />
        <button type="button" className="btn link" onClick={() => { audio.sfx('example'); load('example-export.csv', SAMPLE); }}>Try an example</button>
        <p className="muted small">
          Suggestions are a starting point. Check each one before you use the converted file.
        </p>
      </aside>

      <section className="panel output">
        {error && <div className="notice error">{error}</div>}
        {!columns.length ? (
          <div className="empty">
            <h2>Match your columns to standard names</h2>
            <p className="muted">Load an export to get suggested matches, adjust them, then download the mapping or the converted data.</p>
          </div>
        ) : (
          <>
            <div className="output-head">
              <div>
                <strong>{mapped} of {columns.length} columns mapped</strong> <span className="muted small">{rows.length} {rows.length === 1 ? 'row' : 'rows'} · {name}</span>
              </div>
              <div className="row">
                <button className="btn" onClick={() => download(`${base}-mapping.json`, JSON.stringify(mapping, null, 2), 'application/json')}>Save matches for next time</button>
                <button className="btn" onClick={() => void downloadTable(`${base}-standard`, converted(), 'xlsx')}>Excel</button>
                <button className="btn" onClick={() => download(`${base}-standard.csv`, toCsv(converted()), 'text/csv')}>CSV</button>
                <button className="btn primary" onClick={() => download(`${base}-standard.json`, JSON.stringify(converted(), null, 2), 'application/json')}>JSON</button>
              </div>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Your column</th><th>Sample value</th><th>Standard name</th><th>How sure</th></tr>
                </thead>
                <tbody>
                  {suggestions.map((s) => {
                    const target = mapping[s.source] ?? '';
                    const overridden = s.source in overrides;
                    return (
                      <tr key={s.source}>
                        <td><code>{s.source}</code></td>
                        <td className="small muted">{String(rows[0]?.[s.source] ?? '').slice(0, 40)}</td>
                        <td>
                          <select
                            value={target}
                            aria-label={`Standard field for ${s.source}`}
                            onChange={(e) => setOverrides((o) => ({ ...o, [s.source]: e.target.value || null }))}
                          >
                            <option value="">— skip this column —</option>
                            {s.alternatives.length > 0 && (
                              <optgroup label="Suggestions">
                                {s.alternatives.map((a) => <option key={`alt-${a}`} value={a}>{a}</option>)}
                              </optgroup>
                            )}
                            <optgroup label={`All ${resource} fields`}>
                              {fieldNames.map((f) => <option key={f} value={f}>{f}</option>)}
                            </optgroup>
                          </select>
                        </td>
                        <td>
                          {overridden ? (
                            <span className="pill info">Your choice</span>
                          ) : s.target ? (
                            <span className={`pill ${s.confidence >= 0.85 ? 'grade-A' : 'warning'}`}>{REASON_LABEL[s.reason ?? ''] ?? s.reason}</span>
                          ) : (
                            <span className="pill">No match found</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
