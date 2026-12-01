import { useEffect, useMemo, useState } from 'react';
import { AUDIENCES, GLOSSARY, GUIDES, type ToolId } from '../guides';
import { AUDIENCES_ES, GLOSSARY_ES, guideFor } from '../guides-es';
import { useTr, useUi } from '../i18n';
import { copyText } from '../util';
import { ListenButton } from '../audio/SoundControls';
import { useAudio } from '../audio/AudioProvider';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Common questions people type, mapped to the right tool. */
const QUICK: Array<{ en: string; es: string; id: ToolId }> = [
  { en: 'Put our affordable homes on our website', es: 'Poner nuestras viviendas asequibles en nuestro sitio web', id: 'publish' },
  { en: 'Can this family afford this home?', es: '¿Puede esta familia pagar esta vivienda?', id: 'costs' },
  { en: 'Does this household qualify?', es: '¿Califica este hogar?', id: 'income' },
  { en: 'Is this ad OK under Fair Housing?', es: '¿Este anuncio cumple con Vivienda Justa?', id: 'fair-housing' },
  { en: 'Fix the mistakes in my spreadsheet', es: 'Corregir errores en mi hoja de cálculo', id: 'validate' },
];

export function Home() {
  const ui = useUi();
  const tr = useTr();
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState(false);
  const audio = useAudio();
  const mcpUrl = `${window.location.origin}/api/mcp`;

  const results = useMemo(() => {
    const words = norm(q).split(/\s+/).filter((w) => w.length > 1);
    if (!words.length) return [];
    return (Object.keys(GUIDES) as ToolId[])
      .map((id) => {
        const g = guideFor(id, ui);
        const hay = norm([g.title, g.tab, g.oneLiner, GUIDES[id].keywords ?? '', guideFor(id, ui === 'es' ? 'en' : 'es').title].join(' '));
        const score = words.reduce((n, w) => n + (hay.includes(w) ? 1 : 0), 0);
        return { id, g, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [q, ui]);

  useEffect(() => {
    if (!q.trim()) return;
    const t = setTimeout(() => {
      if (results.length) audio.sfx('search-results');
      else {
        audio.sfx('search-none');
        audio.moment('search-none');
      }
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="home">
      <section className="hero">
        <h1 id="page-title">{tr('Free tools for housing data', 'Herramientas gratuitas de datos de vivienda')}</h1>
        <p className="lead">
          {tr(
            'Publish affordable homes, check if a home is affordable, catch Fair Housing problems, and clean up spreadsheets of listings. No account needed. Your files never leave your computer.',
            'Publique viviendas asequibles, vea si una vivienda es asequible, detecte problemas de Vivienda Justa y limpie hojas de cálculo de viviendas. No necesita cuenta. Sus archivos nunca salen de su computadora.',
          )}
        </p>
        <ListenButton page="home" />
        <div className="ask" role="search">
          <label htmlFor="ask-input" className="ask-label">
            {tr('What do you want to do?', '¿Qué quiere hacer?')}
          </label>
          <input
            id="ask-input"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tr('e.g. "income limits" or "fix my spreadsheet"', 'p. ej. "límites de ingreso" o "corregir mi hoja"')}
            aria-describedby="ask-hint"
            autoComplete="off"
          />
          <p id="ask-hint" className="sr-only">
            {tr('Matching tools appear below as you type.', 'Las herramientas que coinciden aparecen abajo mientras escribe.')}
          </p>
          <div aria-live="polite">
            {q.trim() && (
              <ul className="ask-results">
                {results.length ? (
                  results.map(({ id, g }) => (
                    <li key={id}>
                      <a href={`#/${id}`}>
                        <strong>{g.title}</strong>
                        <span className="small muted">{g.oneLiner}</span>
                      </a>
                    </li>
                  ))
                ) : (
                  <li className="small muted">{tr('No match. Try another word, or browse the tools below.', 'Sin resultados. Pruebe otra palabra o vea las herramientas abajo.')}</li>
                )}
              </ul>
            )}
          </div>
          {!q.trim() && (
            <div className="quick">
              {QUICK.map((x) => (
                <a key={x.id} className="chip" href={`#/${x.id}`}>
                  {x[ui]}
                </a>
              ))}
            </div>
          )}
        </div>
      </section>

      {AUDIENCES.map((a) => {
        const t = ui === 'es' ? (AUDIENCES_ES[a.title] ?? a) : a;
        return (
          <section key={a.title} className="audience">
            <h2>{t.title}</h2>
            <p className="muted">{t.blurb}</p>
            <div className="cards">
              {a.tools.map((id) => {
                const g = guideFor(id, ui);
                return (
                  <a key={id} className={id === 'publish' ? 'card featured' : 'card'} href={`#/${id}`}>
                    <h3>{g.title}</h3>
                    <p>{g.oneLiner}</p>
                    <span className="card-cta">{tr('Open →', 'Abrir →')}</span>
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}

      <section className="audience">
        <h2>{tr('Use these tools inside Claude', 'Use estas herramientas dentro de Claude')}</h2>
        <p className="muted">
          {tr(
            'Ask Claude in plain English, for example "check this listing description for Fair Housing problems", and it will use these tools for you.',
            'Pregúntele a Claude con sus propias palabras, por ejemplo "revisa esta descripción por problemas de Vivienda Justa", y usará estas herramientas por usted.',
          )}
        </p>
        <ol className="steps">
          <li>
            {tr('In Claude, open ', 'En Claude, abra ')}
            <strong>{tr('Settings → Connectors → Add custom connector', 'Configuración → Conectores → Agregar conector personalizado')}</strong>.
          </li>
          <li>
            {tr('Name it ', 'Llámelo ')}
            <strong>Access To Housing Data</strong>
            {tr(' and paste this address:', ' y pegue esta dirección:')}
            <div className="copy-row">
              <code>{mcpUrl}</code>
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  setCopied(await copyText(mcpUrl));
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? tr('Copied', 'Copiado') : tr('Copy', 'Copiar')}
              </button>
            </div>
          </li>
          <li>{tr('Save it, then ask Claude a question. No login is needed.', 'Guárdelo y hágale una pregunta a Claude. No necesita iniciar sesión.')}</li>
        </ol>
      </section>

      <section className="audience">
        <h2>{tr("Words you'll see", 'Palabras que verá')}</h2>
        <dl className="glossary">
          {(ui === 'es' ? GLOSSARY_ES : GLOSSARY).map(([term, def]) => (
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
