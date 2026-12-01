import { useEffect, useMemo, useState } from 'react';
import { SchemaIndex, withAffordabilityAddOn, type Language, type Schema } from '@access-to-housing-data/core';
import { Explorer } from './pages/Explorer';
import { Codegen } from './pages/Codegen';
import { MockData } from './pages/MockData';
import { Validator } from './pages/Validator';
import { Home } from './pages/Home';
import { Guide } from './Guide';
import { AffordableKit } from './pages/AffordableKit';
import { CostCalculator } from './pages/CostCalculator';
import { IncomeLimits } from './pages/IncomeLimits';
import { PublishFinder } from './pages/PublishFinder';
import { GUIDES, type ToolId } from './guides';
import { Mapper } from './pages/Mapper';
import { Changes } from './pages/Changes';
import { ListingForm } from './pages/ListingForm';
import { Study } from './pages/Study';
import { FairHousing } from './pages/FairHousing';

const TABS: Array<{ id: string; label: string }> = [
  { id: 'home', label: 'Home' },
  ...(['listing', 'fair-housing', 'affordable', 'finder', 'income', 'costs', 'validate', 'map', 'explore', 'study', 'changes', 'mock', 'codegen'] as ToolId[]).map((id) => ({
    id,
    label: GUIDES[id].tab,
  })),
];
type TabId = string;

function tabFromHash(): TabId {
  const h = window.location.hash.replace('#/', '').split('/')[0]?.split('?')[0];
  return TABS.find((t) => t.id === h)?.id ?? 'home';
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
    const onHash = () => {
      const next = tabFromHash();
      setTab((cur) => {
        if (cur !== next) window.scrollTo(0, 0);
        return next;
      });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const index = useMemo(() => (schema ? new SchemaIndex(withAffordabilityAddOn(schema)) : null), [schema]);

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#/home" aria-label="Home">
          <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
            <path d="M4 15 16 5l12 10v12H4z" fill="currentColor" />
            <rect x="13" y="19" width="6" height="8" fill="var(--bg)" />
          </svg>
          <div>
            <div className="brand-name">Access To Housing Data</div>
            <div className="brand-sub">Free tools for real estate listing data</div>
          </div>
        </a>
        <nav className="tabs" aria-label="Tools">
          {TABS.map((t) => (
            <a key={t.id} href={`#/${t.id}`} className={tab === t.id ? 'tab active' : 'tab'} aria-current={tab === t.id ? 'page' : undefined}>
              {t.label}
            </a>
          ))}
        </nav>
        <label className="lang">
          <span className="sr-only">Language for field names</span>
          <select value={lang} onChange={(e) => setLang(e.target.value as Language)}>
            <option value="en">English</option>
            <option value="fr">Français (CA)</option>
            <option value="es">Español</option>
          </select>
        </label>
      </header>

      <main className="main">
        {tab !== 'home' && <Guide id={tab as ToolId} />}
        {tab === 'home' && <Home />}
        {error && <div className="notice error">Could not load the schema ({error}). Try refreshing.</div>}
        {!index && !error && !['fair-housing', 'home', 'costs', 'affordable', 'income', 'finder'].includes(tab) && <div className="loading">Loading dictionary…</div>}
        {index && tab === 'explore' && <Explorer index={index} lang={lang} />}
        {index && tab === 'codegen' && <Codegen index={index} />}
        {index && tab === 'mock' && <MockData index={index} />}
        {index && tab === 'validate' && <Validator index={index} />}
        {index && tab === 'map' && <Mapper index={index} />}
        {index && tab === 'listing' && <ListingForm index={index} lang={lang} />}
        {index && tab === 'changes' && <Changes index={index} />}
        {index && tab === 'study' && <Study index={index} />}
        {tab === 'fair-housing' && <FairHousing />}
        {tab === 'costs' && <CostCalculator />}
        {tab === 'affordable' && <AffordableKit />}
        {tab === 'income' && <IncomeLimits />}
        {tab === 'finder' && <PublishFinder />}
      </main>

      <footer className="footer">
        An <a href="https://dougdevitre.org" target="_blank" rel="noreferrer">Access To</a> project by Doug Devitre · housing-data.dougdevitre.org ·
        Open source (MIT). Not affiliated with or endorsed by RESO. Field definitions derived from the RESO Data
        Dictionary under the RESO EULA. Files you validate stay in your browser.{' '}
        <a href="https://github.com/dougdevitre/access-to-housing-data" target="_blank" rel="noreferrer">
          Source on GitHub
        </a>
      </footer>
    </div>
  );
}
