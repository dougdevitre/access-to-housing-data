import { useMemo, useState } from 'react';
import { CATEGORY_LABELS, FAIR_HOUSING_SOURCES, checkFairHousing, type FairHousingFinding } from '@access-to-housing-data/core';

const SAMPLE =
  'Charming three-bedroom home with a master bedroom, family room and walk-in closets. Perfect for a couple — adults only, no kids. ' +
  'Quiet streets, walking distance to the park, near great schools in an exclusive neighborhood.';

export function FairHousing() {
  const [text, setText] = useState('');
  const result = useMemo(() => checkFairHousing(text), [text]);

  return (
    <div className="two-col output-first">
      <aside className="panel controls">
        <h2 className="panel-title">About this checker</h2>
        <p className="small">
          It flags wording in listing remarks and ads for review, based on HUD's guidance on advertising under the Fair Housing Act.
          Phrases HUD's guidance describes as acceptable, such as "master bedroom", "family room" and "walking distance", are not
          flagged.
        </p>
        <ul className="legend small">
          <li><span className="pill error">Likely issue</span> Matches an explicit preference or limitation of the kind HUD's guidance describes.</li>
          <li><span className="pill warning">Review</span> Depends on context, or reflects common industry practice rather than HUD's guidance.</li>
        </ul>
        <div className="notice warn small">{result.disclaimer}</div>
        <h2 className="panel-title">Sources</h2>
        <ul className="small sources">
          {Object.values(FAIR_HOUSING_SOURCES).map((s) => (
            <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>
          ))}
        </ul>
      </aside>

      <section className="panel output">
        <div className="output-head">
          <label htmlFor="fh-text"><strong>Listing remarks or ad text</strong></label>
          <div className="row">
            <button className="btn link" onClick={() => setText(SAMPLE)}>Try a sample</button>
            <button className="btn" disabled={!text} onClick={() => setText('')}>Clear</button>
          </div>
        </div>
        <textarea id="fh-text" className="prose-input" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste public remarks, an ad or a social post…" />

        {text.trim() && (
          <>
            <div className="stats">
              <div className={`stat ${result.likely ? 'bad' : 'good'}`}><div className="stat-value">{result.likely}</div><div className="stat-label">Likely issues</div></div>
              <div className={`stat ${result.review ? 'warn' : 'good'}`}><div className="stat-value">{result.review}</div><div className="stat-label">To review</div></div>
            </div>
            <h3>Highlighted</h3>
            <p className="highlighted">{highlight(text, result.findings)}</p>
            {result.findings.length ? (
              <div className="table-wrap">
                <table className="table wrap">
                  <thead><tr><th>Phrase</th><th>Category</th><th>Why it's flagged</th><th>Suggestion</th></tr></thead>
                  <tbody>
                    {result.findings.map((f, i) => (
                      <tr key={i}>
                        <td><mark className={f.level}>{f.match}</mark></td>
                        <td>
                          <span className={`pill ${f.level === 'likely' ? 'error' : 'warning'}`}>{f.level === 'likely' ? 'Likely issue' : 'Review'}</span>
                          <div className="small muted">{CATEGORY_LABELS[f.category]}</div>
                        </td>
                        <td className="small">
                          {f.message}{' '}
                          <a href={FAIR_HOUSING_SOURCES[f.source].url} target="_blank" rel="noreferrer">{f.source === 'hud-1995' ? 'HUD guidance' : '24 CFR 100.75'} ↗</a>
                        </td>
                        <td className="small">{f.suggestion}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="notice good">No flagged phrases. That does not mean the text is compliant; read it with the context in mind.</div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function highlight(text: string, findings: FairHousingFinding[]) {
  const parts: Array<string | JSX.Element> = [];
  let pos = 0;
  findings.forEach((f, i) => {
    if (f.start < pos) return;
    parts.push(text.slice(pos, f.start));
    parts.push(<mark key={i} className={f.level} title={f.message}>{text.slice(f.start, f.end)}</mark>);
    pos = f.end;
  });
  parts.push(text.slice(pos));
  return parts;
}
