import { useTr, useUi } from './i18n';

const DISCLAIMER_URL = 'https://github.com/dougdevitre/access-to-housing-data/blob/main/DISCLAIMER.md';

/**
 * The shared Access To notice. The wording is copied word for word from the hub
 * (dougdevitre/access-to, .github/disclaimer/readme-notice.md and notice.es.json).
 * Change it there first, never here.
 */
export const SITE_NOTICE = {
  en: {
    lead: 'Educational information only.',
    body: 'Access To Housing Data is not legal, medical, mental health, financial or safety advice, and using it creates no professional relationship.',
    safety: 'In danger now? Call 911. For crisis support, call or text 988.',
    confirm: 'Confirm anything important with the official source or a licensed professional.',
  },
  es: {
    lead: 'Solo información educativa.',
    body: 'Access To Housing Data no ofrece asesoramiento legal, médico, de salud mental, financiero ni de seguridad, y usarlo no crea ninguna relación profesional.',
    safety: '¿Está en peligro ahora? Llame al 911. Para apoyo en crisis, llame o envíe un texto al 988.',
    confirm: 'Confirme todo lo importante con la fuente oficial o con un profesional con licencia.',
    /** Shown until the hub marks the Spanish as reviewed. */
    unreviewed:
      'Esta traducción al español todavía no ha sido revisada por un traductor profesional. Los números de teléfono son los mismos que en la versión en inglés.',
  },
} as const;

/** On every page, at the top of the footer. */
export function SiteNotice() {
  const tr = useTr();
  const ui = useUi();
  const { en, es } = SITE_NOTICE;
  return (
    <section className="site-notice" aria-label={tr('Important notice', 'Aviso importante')}>
      <p>
        <strong>{tr(en.lead, es.lead)}</strong> {tr(en.body, es.body)} <strong>{tr(en.safety, es.safety)}</strong>{' '}
        {tr(en.confirm, es.confirm)}{' '}
        <a href={DISCLAIMER_URL} target="_blank" rel="noopener noreferrer">
          {tr('Read the full disclaimer', 'Lea el aviso completo (en inglés)')}
          <span className="sr-only"> {tr('(opens in a new tab)', '(se abre en una pestaña nueva)')}</span>
        </a>
      </p>
      {ui === 'es' && <p className="site-notice-note">{es.unreviewed}</p>}
    </section>
  );
}
