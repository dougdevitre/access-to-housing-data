import { Suspense, lazy, useEffect, useRef, useState, type ComponentType } from 'react';
import type { Language, SchemaIndex } from '@access-to-housing-data/core';
import { Guide } from './Guide';
import { NAV_GROUPS, type ToolId } from './guides';
import { guideFor } from './guides-es';
import { LangContext, uiFor, useTr } from './i18n';
import { useSchemaIndex } from './schema-loader';
import { usePersistentState } from './storage';
import { Feedback } from './Feedback';
import { SiteNotice } from './SiteNotice';
import { Home } from './pages/Home';
import { AudioProvider, useAudio } from './audio/AudioProvider';
import { SoundMenu } from './audio/SoundControls';

type PageProps = { index: SchemaIndex; lang: Language };

function page<K extends string>(loader: () => Promise<Record<K, ComponentType<never>>>, name: K) {
  return lazy(async () => ({ default: (await loader())[name] as ComponentType<Partial<PageProps>> }));
}

/** Every tool page, loaded only when opened. `needsIndex` pages also load the dictionary. */
const PAGES: Record<ToolId, { C: ComponentType<Partial<PageProps>>; needsIndex: boolean }> = {
  publish: { C: page(() => import('./pages/PublishWizard'), 'PublishWizard'), needsIndex: true },
  finder: { C: page(() => import('./pages/PublishFinder'), 'PublishFinder'), needsIndex: false },
  income: { C: page(() => import('./pages/IncomeLimits'), 'IncomeLimits'), needsIndex: false },
  costs: { C: page(() => import('./pages/CostCalculator'), 'CostCalculator'), needsIndex: false },
  affordable: { C: page(() => import('./pages/AffordableKit'), 'AffordableKit'), needsIndex: false },
  listing: { C: page(() => import('./pages/ListingForm'), 'ListingForm'), needsIndex: true },
  'fair-housing': { C: page(() => import('./pages/FairHousing'), 'FairHousing'), needsIndex: false },
  study: { C: page(() => import('./pages/Study'), 'Study'), needsIndex: true },
  validate: { C: page(() => import('./pages/Validator'), 'Validator'), needsIndex: true },
  map: { C: page(() => import('./pages/Mapper'), 'Mapper'), needsIndex: true },
  explore: { C: page(() => import('./pages/Explorer'), 'Explorer'), needsIndex: true },
  changes: { C: page(() => import('./pages/Changes'), 'Changes'), needsIndex: true },
  mock: { C: page(() => import('./pages/MockData'), 'MockData'), needsIndex: true },
  codegen: { C: page(() => import('./pages/Codegen'), 'Codegen'), needsIndex: true },
};

type TabId = ToolId | 'home';

function tabFromHash(): TabId {
  const h = window.location.hash.replace('#/', '').split('/')[0]?.split('?')[0] ?? '';
  return (h in PAGES ? h : 'home') as TabId;
}

export function App() {
  const [tab, setTab] = useState<TabId>(tabFromHash);
  const [lang, setLang] = usePersistentState<Language>('lang', () => (navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en'));
  const [bigText, setBigText] = usePersistentState('big-text', false);
  const ui = uiFor(lang);
  const entry = tab === 'home' ? null : PAGES[tab];
  const { index, error } = useSchemaIndex(!!entry?.needsIndex);

  useEffect(() => {
    const onHash = () => {
      const next = tabFromHash();
      setTab((cur) => {
        if (cur !== next) {
          window.scrollTo(0, 0);
          // Move focus to the page heading so screen readers announce the new page.
          requestAnimationFrame(() => document.getElementById('main')?.focus({ preventScroll: true }));
        }
        return next;
      });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.documentElement.lang = ui;
    document.documentElement.classList.toggle('big-text', bigText);
    const g = tab === 'home' ? null : guideFor(tab, ui);
    document.title = g ? `${g.title} · Access To Housing Data` : 'Access To Housing Data';
  }, [ui, bigText, tab]);

  return (
    <LangContext.Provider value={{ lang, ui }}>
      <AudioProvider page={tab}>
      <PageSounds tab={tab} />
      <div className="app">
        <a className="skip-link" href="#main" onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}>
          {ui === 'es' ? 'Saltar al contenido' : 'Skip to main content'}
        </a>
        <header className="topbar">
          <a className="brand" href="#/home">
            <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
              <path d="M4 15 16 5l12 10v12H4z" fill="currentColor" />
              <rect x="13" y="19" width="6" height="8" fill="var(--bg)" />
            </svg>
            <div>
              <div className="brand-name">Access To Housing Data</div>
              <div className="brand-sub">{ui === 'es' ? 'Herramientas gratuitas de datos de vivienda' : 'Free tools for housing data'}</div>
            </div>
          </a>
          <Nav tab={tab} />
          <div className="top-actions">
            <SoundMenu />
            <label className="lang">
              <span className="sr-only">{ui === 'es' ? 'Idioma' : 'Language'}</span>
              <select value={lang} onChange={(e) => setLang(e.target.value as Language)}>
                <option value="en">English</option>
                <option value="es">Español</option>
                <option value="fr">Français (field names only)</option>
              </select>
            </label>
            <button type="button" className="btn ghost small-btn" aria-pressed={bigText} onClick={() => setBigText(!bigText)}>
              {ui === 'es' ? 'Letra grande' : 'Larger text'}
            </button>
          </div>
        </header>

        <main className="main" id="main" tabIndex={-1}>
          {tab === 'home' ? (
            <Home />
          ) : (
            <>
              <Guide id={tab} />
              {error && (
                <div className="notice error" role="alert">
                  {ui === 'es' ? 'No se pudo cargar el diccionario' : 'Could not load the dictionary'} ({error}).{' '}
                  {ui === 'es' ? 'Actualice la página.' : 'Try refreshing.'}
                </div>
              )}
              {entry && (!entry.needsIndex || index) ? (
                <Suspense fallback={<Loading />}>
                  <entry.C index={index ?? undefined} lang={lang} />
                </Suspense>
              ) : (
                !error && <Loading />
              )}
            </>
          )}
        </main>

        <footer className="footer">
          <SiteNotice />
          {/* Left out of printouts. The notice above is not. */}
          <div className="no-print">
            <div className="footer-row">
              <Feedback />
              <a className="btn link" href="#/home">
                {ui === 'es' ? 'Todas las herramientas' : 'All tools'}
              </a>
            </div>
            {ui === 'es'
              ? 'Un proyecto de Access To por Doug Devitre · Código abierto (MIT). Sin afiliación ni respaldo de RESO. Las definiciones de campos derivan del Diccionario de Datos RESO bajo la licencia EULA de RESO. Sus archivos se quedan en su navegador.'
              : 'An Access To project by Doug Devitre · Open source (MIT). Not affiliated with or endorsed by RESO. Field definitions derived from the RESO Data Dictionary under the RESO EULA. Files you check stay in your browser.'}{' '}
            <a href="https://dougdevitre.org" target="_blank" rel="noreferrer">
              dougdevitre.org
            </a>{' '}
            ·{' '}
            <a href="https://github.com/dougdevitre/access-to-housing-data" target="_blank" rel="noreferrer">
              {ui === 'es' ? 'Código en GitHub' : 'Source on GitHub'}
            </a>
            <SupportLine />
          </div>
        </footer>
      </div>
      </AudioProvider>
    </LangContext.Provider>
  );
}

/** Says first that the site is free. Both links go to Doug Devitre, who builds it. */
function SupportLine() {
  const tr = useTr();
  const newTab = tr('(opens in a new tab)', '(se abre en una pestaña nueva)');
  return (
    <p className="support-line">
      {tr(
        'This site is free, and you never have to pay to use it. If you’d like to support its development:',
        'Este sitio es gratis y nunca tiene que pagar para usarlo. Si desea apoyar su desarrollo:',
      )}{' '}
      <span className="support-links">
        <a href="https://venmo.com/u/dougdevitre" target="_blank" rel="noopener noreferrer">
          Venmo<span className="sr-only"> {newTab}</span>
        </a>{' '}
        {tr('or', 'o')}{' '}
        <a href="https://cash.app/$DouglasDevitre" target="_blank" rel="noopener noreferrer">
          Cash App<span className="sr-only"> {newTab}</span>
        </a>
        .
      </span>
    </p>
  );
}

/** A soft page-turn sound on navigation (only when effects are on). */
function PageSounds({ tab }: { tab: TabId }) {
  const { sfx, moment } = useAudio();
  const first = useRef(true);
  const count = useRef(0);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    sfx('page');
    if (++count.current === 2) moment('first-tip');
  }, [tab, sfx, moment]);
  return null;
}

function Loading() {
  const tr = useTr();
  return (
    <div className="loading" role="status">
      {tr('Loading…', 'Cargando…')}
    </div>
  );
}

/** Four menus instead of fourteen tabs. Closes on navigation, outside click and Escape. */
function Nav({ tab }: { tab: TabId }) {
  const [open, setOpen] = useState<string | null>(null);
  const ref = useRef<HTMLElement>(null);
  const tr = useTr();
  const { sfx } = useAudio();
  const ui = tr('en', 'es') as 'en' | 'es';

  useEffect(() => setOpen(null), [tab]);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const btn = ref.current?.querySelector<HTMLButtonElement>(`[data-menu="${open}"]`);
        setOpen(null);
        btn?.focus();
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <nav className="menus" aria-label={tr('Tools', 'Herramientas')} ref={ref}>
      <a href="#/home" className={tab === 'home' ? 'menu-btn active' : 'menu-btn'} aria-current={tab === 'home' ? 'page' : undefined}>
        {tr('Home', 'Inicio')}
      </a>
      {NAV_GROUPS.map((g) => {
        const isOpen = open === g.id;
        const current = (g.tools as string[]).includes(tab);
        return (
          <div className="menu" key={g.id}>
            <button
              type="button"
              data-menu={g.id}
              className={current ? 'menu-btn active' : 'menu-btn'}
              aria-expanded={isOpen}
              aria-controls={`menu-${g.id}`}
              onClick={() => {
                setOpen(isOpen ? null : g.id);
                sfx(isOpen ? 'menu-close' : 'menu-open');
              }}
            >
              {g[ui]} <span aria-hidden="true">▾</span>
            </button>
            {isOpen && (
              <ul className="menu-list" id={`menu-${g.id}`}>
                {g.tools.map((id) => {
                  const gd = guideFor(id, ui);
                  return (
                    <li key={id}>
                      <a href={`#/${id}`} aria-current={tab === id ? 'page' : undefined} className={tab === id ? 'active' : ''}>
                        <strong>{gd.tab}</strong>
                        <span className="small muted clamp2">{gd.oneLiner}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}
