import { useEffect, useMemo, useState } from 'react';
import { SchemaIndex, type Language, type Schema } from '@access-to-housing-data/core';
import { Explorer } from './pages/Explorer';
import { Codegen } from './pages/Codegen';
import { MockData } from './pages/MockData';
import { Validator } from './pages/Validator';
import { Mapper } from './pages/Mapper';
import { Changes } from './pages/Changes';
import { ListingForm } from './pages/ListingForm';
import { Study } from './pages/Study';
import { FairHousing } from './pages/FairHousing';

const TABS = [
  { id: 'explore', label: 'Explore' },
  { id: 'codegen', label: 'Generate code' },
  { id: 'mock', label: 'Mock data' },
  { id: 'validate', label: 'Validate' },
  { id: 'map', label: 'Map fields' },
  { id: 'listing', label: 'Listing form' },
  { id: 'fair-housing', label: 'Fair Housing' },
  { id: 'changes', label: 'Changes' },
  { id: 'study', label: 'Study' },
] as const;
type TabId = (typeof TABS)[number]['id'];

function tabFromHash(): TabId {
  const h = window.location.hash.replace('#/', '').split('/')[0];
  return (TABS.find((t) => t.id === h)?.id ?? 'explore') as TabId;
}

export function App() {
  const [schema, setSchema] = useState<Schema | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>(tabFromHash);
  const [lang, setLang] = useState<Language>('en');

  useEffect(() => {
    fetch('/schema.json')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<Schema>;
      })
      .then(setSchema)
      .catch((e: Error) => setError(e.message));
    const onHash = () => setTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const index = useMemo(() => (schema ? new SchemaIndex(schema) : null), [schema]);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
            <path d="M4 15 16 5l12 10v12H4z" fill="currentColor" />
            <rect x="13" y="19" width="6" height="8" fill="var(--bg)" />
          </svg>
          <div>
            <div className="brand-name">Access To Housing Data</div>
            <div className="brand-sub">
              Open tools for the RESO Data Dictionary {schema ? schema.dictionaryVersion : ''}
            </div>
          </div>
        </div>
        <nav className="tabs" aria-label="Tools">
          {TABS.map((t) => (
            <a key={t.id} href={`#/${t.id}`} className={tab === t.id ? 'tab active' : 'tab'} aria-current={tab === t.id ? 'page' : undefined}>
              {t.label}
            </a>
          ))}
        </nav>
        <label className="lang">
          <span className="sr-only">Language</span>
          <select value={lang} onChange={(e) => setLang(e.target.value as Language)}>
            <option value="en">English</option>
            <option value="fr">Français (CA)</option>
            <option value="es">Español</option>
          </select>
        </label>
      </header>

      <main className="main">
        {error && <div className="notice error">Could not load the schema ({error}). Try refreshing.</div>}
        {!index && !error && tab !== 'fair-housing' && <div className="loading">Loading dictionary…</div>}
        {index && tab === 'explore' && <Explorer index={index} lang={lang} />}
        {index && tab === 'codegen' && <Codegen index={index} />}
        {index && tab === 'mock' && <MockData index={index} />}
        {index && tab === 'validate' && <Validator index={index} />}
        {index && tab === 'map' && <Mapper index={index} />}
        {index && tab === 'listing' && <ListingForm index={index} lang={lang} />}
        {index && tab === 'changes' && <Changes index={index} />}
        {index && tab === 'study' && <Study index={index} />}
        {tab === 'fair-housing' && <FairHousing />}
      </main>

      <footer className="footer">
        Open source (MIT). Not affiliated with or endorsed by RESO. Field definitions derived from the RESO Data
        Dictionary under the RESO EULA. Files you validate stay in your browser.{' '}
        <a href="https://github.com/dougdevitre/access-to-housing-data" target="_blank" rel="noreferrer">
          Source on GitHub
        </a>
      </footer>
    </div>
  );
}
