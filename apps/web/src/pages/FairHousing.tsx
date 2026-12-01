import { useEffect, useMemo, useState } from 'react';
import { useAudio } from '../audio/AudioProvider';
import { CATEGORY_LABELS, CATEGORY_LABELS_ES, FAIR_HOUSING_SOURCES, checkFairHousing, type FairHousingFinding } from '@access-to-housing-data/core';
import { useTr, useUi } from '../i18n';
import { Term } from '../Term';

const SAMPLE_ES =
  'Hermosa casa de tres recámaras con recámara principal y sala familiar. Ideal para una pareja: solo adultos, no se aceptan niños. ' +
  'Calles tranquilas, a pocos pasos del parque, cerca de las mejores escuelas en un vecindario exclusivo.';

const SAMPLE =
  'Charming three-bedroom home with a master bedroom, family room and walk-in closets. Perfect for a couple — adults only, no kids. ' +
  'Quiet streets, walking distance to the park, near great schools in an exclusive neighborhood.';

export function FairHousing() {
  const tr = useTr();
  const ui = useUi();
  const [text, setText] = useState('');
  const result = useMemo(() => checkFairHousing(text, ui), [text, ui]);
  const cats = ui === 'es' ? CATEGORY_LABELS_ES : CATEGORY_LABELS;
  const audio = useAudio();
  useEffect(() => {
    if (text.trim().length < 20) return;
    const t = setTimeout(() => {
      if (result.likely) {
        audio.sfx('fh-flag');
        audio.moment('fh-likely');
      } else if (!result.findings.length) {
        audio.sfx('fh-clear');
        audio.moment('fh-clear');
      }
    }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  const srcLabel = (src: keyof typeof FAIR_HOUSING_SOURCES) => (src === 'hud-1995' ? tr('HUD guidance', 'Guía de HUD') : src === 'hud-source-of-income' ? tr('HUD source-of-income map', 'Mapa de HUD sobre fuente de ingresos') : tr('Industry practice', 'Práctica de la industria'));

  return (
    <div className="two-col output-first">
      <aside className="panel controls">
        <h2 className="panel-title">{tr('About this checker', 'Sobre esta revisión')}</h2>
        <p className="small">
          {tr(
            'It flags wording in listing remarks and ads for review, based on HUD\'s guidance on advertising under the Fair Housing Act. Phrases HUD\'s guidance describes as acceptable, such as "master bedroom", "family room" and "walking distance", are not flagged. Works on ads written in English or Spanish.',
            'Marca palabras en descripciones y anuncios para revisión, según la guía de HUD sobre publicidad bajo la Ley de Vivienda Justa. Las frases que HUD considera aceptables, como "master bedroom", "family room" y "walking distance", no se marcan. Revisa anuncios escritos en inglés o en español.',
          )}
        </p>
        <ul className="legend small">
          <li><span className="pill error">{tr('Likely issue', 'Probable problema')}</span> {tr("Matches an explicit preference or limitation of the kind HUD's guidance describes.", 'Coincide con una preferencia o limitación explícita del tipo que describe HUD.')}</li>
          <li><span className="pill warning">{tr('Review', 'Revisar')}</span> {tr("Depends on context, or reflects common industry practice rather than HUD's guidance.", 'Depende del contexto, o refleja práctica común de la industria más que la guía de HUD.')}</li>
        </ul>
        <div className="notice warn small">{result.disclaimer}</div>
        <h2 className="panel-title">{tr('Sources', 'Fuentes')}</h2>
        <ul className="small sources">
          {Object.values(FAIR_HOUSING_SOURCES).map((s) => (
            <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>
          ))}
        </ul>
      </aside>

      <section className="panel output">
        <div className="output-head">
          <label htmlFor="fh-text"><strong>{tr('Listing remarks or ad text', 'Descripción o texto del anuncio')}</strong></label>
          <div className="row">
            <button type="button" className="btn link" onClick={() => { audio.sfx('example'); setText(ui === 'es' ? SAMPLE_ES : SAMPLE); }}>{tr('Try an example', 'Probar un ejemplo')}</button>
            <button type="button" className="btn" disabled={!text} onClick={() => setText('')}>{tr('Clear', 'Borrar')}</button>
          </div>
        </div>
        <textarea id="fh-text" className="prose-input" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={tr('Paste public remarks, an ad or a social post…', 'Pegue la descripción, un anuncio o una publicación…')} />

        {text.trim() && (
          <>
            <div className="stats">
              <div className={`stat ${result.likely ? 'bad' : 'good'}`}><div className="stat-value">{result.likely}</div><div className="stat-label">{tr('Likely issues', 'Probables problemas')}</div></div>
              <div className={`stat ${result.review ? 'warn' : 'good'}`}><div className="stat-value">{result.review}</div><div className="stat-label">{tr('To review', 'Por revisar')}</div></div>
            </div>
            <h3>{tr('Highlighted', 'Resaltado')}</h3>
            <p className="highlighted">{highlight(text, result.findings)}</p>
            {result.findings.length ? (
              <div className="table-wrap">
                <table className="table wrap">
                  <thead><tr><th scope="col">{tr('Phrase', 'Frase')}</th><th scope="col">{tr('Category', 'Categoría')}</th><th scope="col">{tr("Why it's flagged", 'Por qué se marca')}</th><th scope="col">{tr('Suggestion', 'Sugerencia')}</th></tr></thead>
                  <tbody>
                    {result.findings.map((f, i) => (
                      <tr key={i}>
                        <td><mark className={f.level}>{f.match}</mark></td>
                        <td>
                          <span className={`pill ${f.level === 'likely' ? 'error' : 'warning'}`}>{f.level === 'likely' ? tr('Likely issue', 'Probable problema') : tr('Review', 'Revisar')}</span>
                          <div className="small muted">{f.category === 'familial-status' || f.category === 'race-color-national-origin' || f.category === 'source-of-income' ? <Term id={f.category === 'source-of-income' ? 'voucher' : f.category}>{cats[f.category]}</Term> : f.category === 'steering' ? <Term id="steering">{cats[f.category]}</Term> : cats[f.category]}</div>
                        </td>
                        <td className="small">
                          {f.message}{' '}
                          <a href={FAIR_HOUSING_SOURCES[f.source].url} target="_blank" rel="noreferrer">{srcLabel(f.source)} ↗</a>
                        </td>
                        <td className="small">{f.suggestion}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="notice good">{tr('No flagged phrases. That does not mean the text is compliant; read it with the context in mind.', 'No se marcaron frases. Eso no significa que el texto cumpla la ley; léalo considerando el contexto.')}</div>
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
