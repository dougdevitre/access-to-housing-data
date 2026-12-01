import { useEffect, useRef, useState } from 'react';
import { sampleAffordableListings, type DataRecord, type SchemaIndex } from '@access-to-housing-data/core';
import { FileDrop } from '../FileDrop';
import { FinderPublisher } from '../FinderPublisher';
import { downloadTable } from '../files';
import { useTr } from '../i18n';
import { IssuesEditor, useIssues } from '../IssuesEditor';
import { PROFILE_EVENT, loadSavedProfile } from '../profile-store';
import { usePersistentState } from '../storage';
import { useAudio } from '../audio/AudioProvider';
import { affordableTemplateRows } from './AffordableKit';
import { IncomeLimits } from './IncomeLimits';

export const PUBLISH_KEY = 'publish-work';

export interface PublishWork {
  step: number;
  name: string;
  records: DataRecord[];
  textValues: boolean;
}

const EMPTY: PublishWork = { step: 0, name: '', records: [], textValues: false };

/** Fictional homes with a few realistic mistakes, so step 2 shows how fixing works. */
function exampleWithMistakes(): DataRecord[] {
  const homes = sampleAffordableListings();
  if (homes[0]) homes[0] = { ...homes[0], ListPrice: '$1,150' };
  if (homes[1]) homes[1] = { ...homes[1], StandardStatus: 'active' };
  if (homes[2]) {
    const { BedroomsTotal, ...rest } = homes[2];
    homes[2] = { ...rest, bedroomstotal: BedroomsTotal };
  }
  if (homes[3]) homes[3] = { ...homes[3], AH_WaitlistStatus: 'Waitlist Opn' };
  return homes;
}

export function PublishWizard({ index }: { index: SchemaIndex }) {
  const tr = useTr();
  const [w, setW, reset] = usePersistentState<PublishWork>(PUBLISH_KEY, EMPTY);
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const issues = useIssues(index, 'Property', w.records, w.textValues, true);
  const mustFix = issues.filter((i) => i.severity === 'error').length;
  const [hasProfile, setHasProfile] = useState(() => !!loadSavedProfile());
  useEffect(() => {
    const on = () => setHasProfile(!!loadSavedProfile());
    window.addEventListener(PROFILE_EVENT, on);
    return () => window.removeEventListener(PROFILE_EVENT, on);
  }, []);

  const STEPS = [tr('Add homes', 'Agregar viviendas'), tr('Fix problems', 'Corregir problemas'), tr('Income limits', 'Límites de ingreso'), tr('Publish', 'Publicar')];
  const audio = useAudio();
  const go = (step: number) => {
    audio.sfx(step > w.step ? (step === STEPS.length - 1 ? 'step-done' : 'step-next') : 'step-back');
    if (step > w.step && w.step === 1 && mustFix) audio.moment('step2-left');
    setW({ ...w, step });
  };
  useEffect(() => {
    if (w.step === 0 && w.records.length) audio.moment('step1-loaded');
    if (w.step === 3) audio.moment('step4-preview');
    else if (!first.current) audio.moment(`publish-step${w.step + 1}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.step, w.records.length]);

  // After changing steps, move focus to the step heading so keyboard and screen reader users land in the right place.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus();
  }, [w.step]);

  const done = [w.records.length > 0, w.records.length > 0 && mustFix === 0, hasProfile, false];

  return (
    <div className="wizard">
      <nav aria-label={tr('Progress', 'Progreso')}>
        <ol className="progress">
          {STEPS.map((s, i) => (
            <li key={s} className={i === w.step ? 'current' : done[i] ? 'done' : ''} aria-current={i === w.step ? 'step' : undefined}>
              <button type="button" onClick={() => go(i)} disabled={i > 0 && !w.records.length}>
                <span className="progress-num" aria-hidden="true">
                  {done[i] && i !== w.step ? '✓' : i + 1}
                </span>
                <span>
                  <span className="sr-only">
                    {tr('Step', 'Paso')} {i + 1}:{' '}
                  </span>
                  {s}
                  {done[i] && i !== w.step && <span className="sr-only"> ({tr('done', 'listo')})</span>}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <h2 className="step-title" tabIndex={-1} ref={heading}>
        {tr('Step', 'Paso')} {w.step + 1} {tr('of', 'de')} 4: {STEPS[w.step]}
      </h2>

      {w.step === 0 && (
        <div className="panel">
          <p>{tr('Choose one way to add the homes you want to publish.', 'Elija una forma de agregar las viviendas que quiere publicar.')}</p>
          <div className="kit-grid">
            <div className="card static">
              <h3>{tr('Upload your spreadsheet', 'Suba su hoja de cálculo')}</h3>
              <FileDrop
                onLoad={(t) => {
                  setError(null);
                  setW({ step: 0, name: t.name.replace(/\.[^.]+$/, ''), records: t.records, textValues: t.textValues });
                }}
                onError={setError}
              />
            </div>
            <div className="card static">
              <h3>{tr('Start from the template', 'Empiece con la plantilla')}</h3>
              <p className="small">
                {tr('A spreadsheet with every column and one example row. Fill it in, then upload it here.', 'Una hoja con todas las columnas y una fila de ejemplo. Llénela y súbala aquí.')}
              </p>
              <div className="row wrap">
                <button type="button" className="btn" onClick={() => void downloadTable('affordable-homes-template', affordableTemplateRows(), 'xlsx')}>
                  {tr('Download Excel template', 'Descargar plantilla Excel')}
                </button>
                <button type="button" className="btn ghost" onClick={() => void downloadTable('affordable-homes-template', affordableTemplateRows(), 'csv')}>
                  CSV
                </button>
              </div>
            </div>
            <div className="card static">
              <h3>{tr('Add homes one at a time', 'Agregue viviendas una por una')}</h3>
              <p className="small">
                {tr('Fill in a form for each home, then click "Add to my homes list".', 'Llene un formulario por vivienda y haga clic en "Agregar a mi lista".')}
              </p>
              <a className="btn" href="#/listing?affordable=1&to=publish">
                {tr('Open the form', 'Abrir el formulario')}
              </a>
            </div>
            <div className="card static">
              <h3>{tr('Just looking?', '¿Solo quiere ver?')}</h3>
              <p className="small">{tr('Load 8 fictional homes to see how it works.', 'Cargue 8 viviendas ficticias para ver cómo funciona.')}</p>
              <button type="button" className="btn" onClick={() => { audio.sfx('example'); setW({ step: 0, name: 'example-homes', records: exampleWithMistakes(), textValues: false }); }}>
                {tr('Try an example', 'Probar un ejemplo')}
              </button>
            </div>
          </div>
          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}
          {w.records.length > 0 && (
            <div className="notice good" role="status">
              {w.records.length} {tr('homes ready', 'viviendas listas')}
              {w.name ? ` (${w.name})` : ''}.
            </div>
          )}
        </div>
      )}

      {w.step === 1 && (
        <div className="panel">
          <p>
            {mustFix
              ? tr(
                  `${mustFix} problems must be fixed before publishing. Use the buttons, or type a new value and click Save.`,
                  `Hay ${mustFix} problemas que deben corregirse antes de publicar. Use los botones o escriba un valor nuevo y haga clic en Guardar.`,
                )
              : tr('No must-fix problems. You can still clean up the "Should fix" items, or move on.', 'No hay problemas obligatorios. Puede limpiar los de "Conviene corregir" o continuar.')}
          </p>
          <IssuesEditor
            index={index}
            resource="Property"
            records={w.records}
            textValues={w.textValues}
            affordability
            fileBase={w.name || 'affordable-homes'}
            showScores={false}
            onChange={(records) => setW({ ...w, records })}
          />
        </div>
      )}

      {w.step === 2 && (
        <div>
          <p className="panel">
            {tr(
              'Optional but recommended: enter your area\'s income limits and click "Save for the finder". Residents can then check if they may qualify. Skip this step if you don\'t have the numbers yet.',
              'Opcional pero recomendado: ingrese los límites de ingreso de su área y haga clic en "Guardar para el buscador". Así los residentes pueden ver si podrían calificar. Omita este paso si aún no tiene los números.',
            )}
          </p>
          <IncomeLimits />
        </div>
      )}

      {w.step === 3 && <FinderPublisher records={w.records} fixHref="#/publish" onPublished={() => audio.moment('publish-done')} />}

      <div className="wizard-nav no-print">
        <button type="button" className="btn ghost" disabled={w.step === 0} onClick={() => go(w.step - 1)}>
          ← {tr('Back', 'Atrás')}
        </button>
        <button
          type="button"
          className="btn link"
          onClick={() => {
            if (window.confirm(tr('Start over? This clears the homes saved in this browser.', '¿Empezar de nuevo? Esto borra las viviendas guardadas en este navegador.'))) {
              audio.sfx('start-over');
              reset();
            }
          }}
        >
          {tr('Start over', 'Empezar de nuevo')}
        </button>
        {w.step < 3 && (
          <button type="button" className="btn primary" disabled={!w.records.length} onClick={() => go(w.step + 1)}>
            {w.step === 2 && !hasProfile ? tr('Skip and continue', 'Omitir y continuar') : tr('Next', 'Siguiente')} →
          </button>
        )}
      </div>
      <p className="small muted">{tr('Your progress is saved in this browser only.', 'Su avance se guarda solo en este navegador.')}</p>
    </div>
  );
}
