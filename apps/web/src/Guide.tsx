import { useState } from 'react';
import { GUIDES, type ToolId } from './guides';

const KEY = 'ahd-guide-collapsed';

function readCollapsed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

/** "How to use this" box shown at the top of every tool. Remembers if the person hid it. */
export function Guide({ id }: { id: ToolId }) {
  const g = GUIDES[id];
  const [open, setOpen] = useState(() => !readCollapsed().includes(id));
  const narrow = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 1000px)').matches;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    try {
      const set = new Set(readCollapsed());
      if (next) set.delete(id);
      else set.add(id);
      localStorage.setItem(KEY, JSON.stringify([...set]));
    } catch {
      /* storage unavailable: ignore */
    }
  };

  return (
    <section className={`guide ${open ? 'open' : ''}`} aria-label={`How to use ${g.title}`}>
      <div className="guide-head">
        <div>
          <h1 className="guide-title">{g.title}</h1>
          <p className="guide-lead">{g.oneLiner}</p>
        </div>
        <button className="btn link" onClick={toggle} aria-expanded={open}>
          {open ? 'Hide instructions' : 'How to use this'}
        </button>
      </div>
      {open && (
        <div className="guide-body">
          <div>
            <h2 className="guide-sub">How to use it</h2>
            <ol className="steps">
              {g.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            {g.example && <p className="small muted">{g.example}</p>}
          </div>
          <details className="guide-extra" open={!narrow}>
            <summary>More about this tool</summary>
            <h2 className="guide-sub">Who it's for</h2>
            <p className="small">{g.who}</p>
            <h2 className="guide-sub">What you get</h2>
            <p className="small">{g.youGet}</p>
            {g.words && (
              <>
                <h2 className="guide-sub">Words to know</h2>
                <dl className="glossary compact">
                  {g.words.map(([t, d]) => (
                    <div key={t}>
                      <dt>{t}</dt>
                      <dd>{d}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </details>
        </div>
      )}
    </section>
  );
}
