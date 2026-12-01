import { useState } from 'react';
import { AUDIENCES, GLOSSARY, GUIDES } from '../guides';
import { copyText } from '../util';

export function Home() {
  const [copied, setCopied] = useState(false);
  const mcpUrl = `${window.location.origin}/api/mcp`;

  return (
    <div className="home">
      <section className="hero">
        <h1>Free tools for real estate listing data</h1>
        <p className="lead">
          Write better listings, catch Fair Housing problems, and clean up spreadsheets of listings so they work in any system.
          No account needed. Your files never leave your computer.
        </p>
        <p className="muted small">Pick what you're trying to do:</p>
      </section>

      {AUDIENCES.map((a) => (
        <section key={a.title} className="audience">
          <h2>{a.title}</h2>
          <p className="muted">{a.blurb}</p>
          <div className="cards">
            {a.tools.map((id) => {
              const g = GUIDES[id];
              return (
                <a key={id} className="card" href={`#/${id}`}>
                  <h3>{g.title}</h3>
                  <p>{g.oneLiner}</p>
                  <span className="card-cta">Open →</span>
                </a>
              );
            })}
          </div>
        </section>
      ))}

      <section className="audience">
        <h2>Use these tools inside Claude</h2>
        <p className="muted">
          Ask Claude in plain English, for example "check this listing description for Fair Housing problems", and it will use these
          tools for you.
        </p>
        <ol className="steps">
          <li>In Claude, open <strong>Settings → Connectors → Add custom connector</strong>.</li>
          <li>
            Name it <strong>Access To Housing Data</strong> and paste this address:
            <div className="copy-row">
              <code>{mcpUrl}</code>
              <button
                className="btn"
                onClick={async () => {
                  setCopied(await copyText(mcpUrl));
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </li>
          <li>Save it, then ask Claude a question. No login is needed.</li>
        </ol>
      </section>

      <section className="audience">
        <h2>Words you'll see</h2>
        <dl className="glossary">
          {GLOSSARY.map(([term, def]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{def}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
