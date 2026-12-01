import { useMemo, useState } from 'react';
import { describeChange, filterChanges, summarizeChanges, toCsv, type SchemaIndex } from '@access-to-housing-data/core';
import { download } from '../util';

export function Changes({ index }: { index: SchemaIndex }) {
  const all = index.schema.changes;
  const [resource, setResource] = useState('');
  const [changeType, setChangeType] = useState('');
  const [elementType, setElementType] = useState('');
  const [from, setFrom] = useState('');
  const [query, setQuery] = useState('');

  const options = useMemo(
    () => ({
      resources: [...new Set(all.map((c) => c.resource).filter(Boolean))].sort() as string[],
      types: [...new Set(all.map((c) => c.changeType).filter(Boolean))] as string[],
      elements: [...new Set(all.map((c) => c.elementType).filter(Boolean))] as string[],
      years: [...new Set(all.map((c) => c.voteDate?.slice(0, 4)).filter(Boolean))].sort().reverse() as string[],
    }),
    [all],
  );
  const shown = useMemo(
    () => filterChanges(all, { resource: resource || undefined, changeType: changeType || undefined, elementType: elementType || undefined, from: from || undefined, query }),
    [all, resource, changeType, elementType, from, query],
  );
  const summary = summarizeChanges(shown);
  const maxMonth = Math.max(1, ...summary.byMonth.map(([, n]) => n));

  return (
    <div className="two-col">
      <aside className="panel controls">
        <h2 className="panel-title">Filter</h2>
        <label className="field">Search<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Field, value or note…" /></label>
        <label className="field">Category
          <select value={resource} onChange={(e) => setResource(e.target.value)}>
            <option value="">All categories</option>{options.resources.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <label className="field">Change
          <select value={changeType} onChange={(e) => setChangeType(e.target.value)}>
            <option value="">All</option>{options.types.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <label className="field">Element
          <select value={elementType} onChange={(e) => setElementType(e.target.value)}>
            <option value="">All</option>{options.elements.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <label className="field">Voted on or after
          <select value={from} onChange={(e) => setFrom(e.target.value)}>
            <option value="">Any time</option>{options.years.map((y) => <option key={y} value={`${y}-01-01`}>{y}</option>)}
          </select>
        </label>
        <p className="muted small">From the dictionary's own change log: what was added or modified since the previous version, and when the workgroup voted on it.</p>
      </aside>

      <section className="panel output">
        <div className="stats">
          <div className="stat"><div className="stat-value">{summary.total.toLocaleString()}</div><div className="stat-label">Changes</div></div>
          {Object.entries(summary.byType).map(([k, n]) => (
            <div className="stat" key={k}><div className="stat-value">{n.toLocaleString()}</div><div className="stat-label">{k}s</div></div>
          ))}
          <div className="stat"><div className="stat-value">{summary.byResource.length}</div><div className="stat-label">Resources touched</div></div>
        </div>

        {summary.byMonth.length > 1 && (
          <>
            <h3>Changes by vote month</h3>
            <div className="bars" role="img" aria-label="Changes by vote month">
              {summary.byMonth.map(([m, n]) => (
                <div className="bar" key={m} title={`${m}: ${n}`}>
                  <div className="bar-fill" style={{ height: `${(n / maxMonth) * 100}%` }} />
                  <div className="bar-label">{m.slice(2)}</div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="output-head">
          <h3>Change log</h3>
          <button className="btn" disabled={!shown.length} onClick={() => download('dictionary-changes.csv', toCsv(shown.map((c) => ({ ...c }))), 'text/csv')}>Export CSV</button>
        </div>
        <div className="table-wrap">
          <table className="table wrap">
            <thead><tr><th>Vote date</th><th>Change</th><th>Details</th></tr></thead>
            <tbody>
              {shown.slice(0, 500).map((c, i) => (
                <tr key={i}>
                  <td className="num">{c.voteDate ?? '—'}</td>
                  <td>
                    <span className={`pill ${c.changeType === 'Addition' ? 'grade-A' : 'warning'}`}>{c.changeType}</span>{' '}
                    {describeChange(c).replace(/^[^:]+:\s*/, '')}
                  </td>
                  <td className="small">
                    {c.details}
                    {c.proposalUrl && <> · <a href={c.proposalUrl} target="_blank" rel="noreferrer">proposal ↗</a></>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {shown.length > 500 && <p className="muted small">Showing the newest 500. Export for all {shown.length.toLocaleString()}.</p>}
      </section>
    </div>
  );
}
