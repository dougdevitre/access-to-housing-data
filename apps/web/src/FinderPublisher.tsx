import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { FINDER_SCRIPT, buildFinderHtml, toFinderListings, type DataRecord } from '@access-to-housing-data/core';
import { useTr, useUi } from './i18n';
import { loadSavedProfile, sha256Base64 } from './profile-store';
import { usePersistentState } from './storage';
import { Term } from './Term';
import { copyText, download } from './util';
import { useAudio } from './audio/AudioProvider';

interface Details {
  title: string;
  org: string;
  contact: string;
  lang: 'en' | 'es';
  useProfile: boolean;
}

/** Details form, download/embed, and a live preview of the resident-facing finder page. */
export function FinderPublisher({ records, before, fixHref = '#/validate', onPublished }: { records: DataRecord[]; before?: ReactNode; fixHref?: string; onPublished?: () => void }) {
  const audio = useAudio();
  const tr = useTr();
  const ui = useUi();
  const [d, setD] = usePersistentState<Details>('finder-details', () => ({
    title: ui === 'es' ? 'Encuentre vivienda asequible' : 'Find affordable housing',
    org: '',
    contact: '',
    lang: ui,
    useProfile: true,
  }));
  const [hash, setHash] = useState<string | undefined>();
  const [copied, setCopied] = useState(false);
  const profile = useMemo(() => loadSavedProfile(), []);

  useEffect(() => {
    sha256Base64(FINDER_SCRIPT).then(setHash, () => setHash(undefined));
  }, []);

  const listings = useMemo(() => toFinderListings(records), [records]);
  const fallbackTitle = d.lang === 'es' ? 'Encuentre vivienda asequible' : 'Find affordable housing';
  const html = useMemo(
    () =>
      buildFinderHtml({
        title: d.title || fallbackTitle,
        organization: d.org || (d.lang === 'es' ? 'Su organización' : 'Your organization'),
        contact: d.contact || undefined,
        listings,
        profile: d.useProfile ? profile : null,
        updated: new Date().toISOString().slice(0, 10),
        scriptHash: hash,
        lang: d.lang,
      }),
    [d, fallbackTitle, listings, profile, hash],
  );

  const missing = {
    rent: listings.filter((l) => l.monthlyCost == null).length,
    ami: listings.filter((l) => l.amiPercent == null).length,
    apply: listings.filter((l) => !l.applyUrl).length,
  };
  const set = (patch: Partial<Details>) => setD({ ...d, ...patch });
  const hasMissing = listings.length > 0 && (missing.rent > 0 || missing.ami > 0 || missing.apply > 0);
  useEffect(() => {
    if (hasMissing) audio.moment('finder-missing');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMissing]);
  const embed = `<iframe src="https://YOUR-WEBSITE.org/affordable-housing-finder.html" title="${(d.title || fallbackTitle).replace(/"/g, '&quot;')}" style="width:100%;height:1000px;border:0" loading="lazy"></iframe>`;

  return (
    <div className="two-col">
      <aside className="panel controls">
        {before}
        <h2 className="panel-title">{tr('Income limits', 'Límites de ingreso')}</h2>
        {profile ? (
          <label className="check">
            <input type="checkbox" checked={d.useProfile} onChange={(e) => set({ useProfile: e.target.checked })} />
            {tr('Let people check if they may qualify', 'Permitir que la gente vea si podría calificar')} ({profile.areaName || tr('your area', 'su área')}, {profile.year}
            {profile.source === 'estimate' ? tr(', estimated', ', estimado') : ''})
          </label>
        ) : (
          <p className="small">
            {tr('Optional: ', 'Opcional: ')}
            <a href="#/income">{tr("enter your area's income limits", 'ingrese los límites de ingreso de su área')}</a>{' '}
            {tr('so visitors can check whether they may qualify.', 'para que los visitantes vean si podrían calificar.')}
          </p>
        )}

        <h2 className="panel-title">{tr('Your details', 'Sus datos')}</h2>
        <label className="field">
          {tr('Language of the page', 'Idioma de la página')}
          <select value={d.lang} onChange={(e) => set({ lang: e.target.value as 'en' | 'es' })}>
            <option value="en">English</option>
            <option value="es">Español</option>
          </select>
        </label>
        <label className="field">
          {tr('Page title', 'Título de la página')}
          <input type="text" value={d.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        <label className="field">
          {tr('Organization name', 'Nombre de la organización')}
          <input type="text" value={d.org} onChange={(e) => set({ org: e.target.value })} placeholder={tr('e.g. Your Housing Authority', 'p. ej. Su Autoridad de Vivienda')} />
        </label>
        <label className="field">
          {tr('Contact for questions (optional)', 'Contacto para preguntas (opcional)')}
          <input type="text" value={d.contact} onChange={(e) => set({ contact: e.target.value })} placeholder={tr('phone or email', 'teléfono o correo')} />
        </label>

        <h2 className="panel-title">{tr('Publish', 'Publicar')}</h2>
        <button type="button" className="btn primary block" disabled={!listings.length} onClick={() => {
            download('affordable-housing-finder.html', html, 'text/html');
            audio.sfx('download');
            onPublished?.();
          }}>
          {tr('Download your finder page', 'Descargar su página')}
        </button>
        <ol className="steps small">
          <li>
            {tr(
              "Upload the downloaded file to your website (for example, as a page or file in WordPress, Squarespace or your city's site).",
              'Suba el archivo descargado a su sitio web (por ejemplo, como página o archivo en WordPress, Squarespace o el sitio de su ciudad).',
            )}
          </li>
          <li>
            {tr('Link to it, or paste this ', 'Enlácelo, o pegue este ')}
            <Term id="embed">{tr('embed code', 'código para insertar')}</Term> {tr('into a page:', 'en una página:')}
          </li>
        </ol>
        <textarea readOnly rows={4} value={embed} aria-label={tr('Embed code', 'Código para insertar')} />
        <button
          type="button"
          className="btn block"
          onClick={async () => {
            setCopied(await copyText(embed));
            audio.sfx('copy');
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? tr('Copied', 'Copiado') : tr('Copy embed code', 'Copiar código')}
        </button>
        <p className="small muted">
          {tr(
            'Replace YOUR-WEBSITE.org with where you uploaded the file. To update listings, make a new file and upload it again.',
            'Reemplace YOUR-WEBSITE.org por donde subió el archivo. Para actualizar, cree un archivo nuevo y súbalo otra vez.',
          )}
        </p>
      </aside>

      <section className="panel output" aria-label={tr('Preview', 'Vista previa')}>
        {!listings.length ? (
          <div className="empty">
            <h2>{tr('Preview your finder', 'Vista previa de su buscador')}</h2>
            <p className="muted">{tr('Add your homes, or click "Try an example", to see what residents will see.', 'Agregue sus viviendas o haga clic en "Probar un ejemplo" para ver lo que verán los residentes.')}</p>
          </div>
        ) : (
          <>
            <div className="output-head">
              <strong>{tr('Preview', 'Vista previa')}</strong>
              <span className="small muted">
                {listings.length} {tr('homes · this is exactly what visitors will see.', 'viviendas · esto es exactamente lo que verán los visitantes.')}
              </span>
            </div>
            {(missing.rent > 0 || missing.ami > 0 || missing.apply > 0) && (
              <div className="notice warn small">
                {tr('Some homes are missing details residents rely on:', 'A algunas viviendas les faltan datos importantes:')}
                {missing.rent > 0 && ` ${missing.rent} ${tr('without rent or price;', 'sin renta o precio;')}`}
                {missing.ami > 0 && ` ${missing.ami} ${tr('without an income limit;', 'sin límite de ingreso;')}`}
                {missing.apply > 0 && ` ${missing.apply} ${tr('without a "how to apply" link.', 'sin enlace para solicitar.')}`}{' '}
                <a href={fixHref}>{tr('Fix these', 'Corregir')}</a>
              </div>
            )}
            <iframe
              className="finder-preview"
              title={tr('Finder preview', 'Vista previa del buscador')}
              sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
              srcDoc={html}
            />
          </>
        )}
      </section>
    </div>
  );
}
