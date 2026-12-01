import { useState } from 'react';
import { generateMockRecords, type DataRecord, type SchemaIndex } from '@access-to-housing-data/core';
import { FileDrop } from '../FileDrop';
import { parseText } from '../files';
import { useTr } from '../i18n';
import { IssuesEditor } from '../IssuesEditor';
import { usePersistentState } from '../storage';

interface Work {
  name: string;
  resource: string;
  records: DataRecord[];
  textValues: boolean;
}

export function Validator({ index }: { index: SchemaIndex }) {
  const tr = useTr();
  const [resource, setResource] = useState('Property');
  const [work, setWork, reset] = usePersistentState<Work | null>('validate-work', null);
  const [error, setError] = useState<string | null>(null);
  const [paste, setPaste] = useState('');

  const start = (name: string, records: unknown[], textValues: boolean) => {
    setError(null);
    const rows = records.filter((r): r is DataRecord => !!r && typeof r === 'object' && !Array.isArray(r));
    if (!rows.length) return setError(tr('No rows found in that file.', 'No se encontraron filas en ese archivo.'));
    setWork({ name, resource, records: rows, textValues });
  };

  const loadExample = () => {
    const recs = generateMockRecords(index, 'Property', { count: 5, seed: 7 });
    // Realistic mistakes so the example shows what can be fixed.
    Object.assign(recs[0]!, { ListPrice: '$450k' });
    Object.assign(recs[1]!, { PropertyType: 'residential', ModificationTimestamp: '2026-03-01 10:00' });
    Object.assign(recs[2]!, { StandardStatus: 'Actve', listingid: 'EX-3' });
    delete recs[3]!.PublicRemarks;
    setResource('Property');
    setError(null);
    setWork({ name: 'example-with-mistakes', resource: 'Property', records: recs, textValues: false });
  };

  return (
    <div className="two-col">
      <aside className="panel controls">
        <h2 className="panel-title">{tr('Your file', 'Su archivo')}</h2>
        <label className="field">
          {tr('What the file contains', 'Qué contiene el archivo')}
          <select value={work?.resource ?? resource} onChange={(e) => (work ? setWork({ ...work, resource: e.target.value }) : setResource(e.target.value))}>
            {index.resourceNames.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <FileDrop onLoad={(t) => start(t.name.replace(/\.[^.]+$/, ''), t.records, t.textValues)} onError={setError} />
        <label className="field">
          {tr('Or paste spreadsheet rows here', 'O pegue filas de su hoja aquí')}
          <textarea rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'ListPrice,PropertyType,City\n350000,Residential,Springfield'} />
        </label>
        <div className="row wrap">
          <button
            type="button"
            className="btn"
            disabled={!paste.trim()}
            onClick={() => {
              try {
                const t = parseText('pasted', paste);
                start('pasted-rows', t.records, t.textValues);
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            {tr('Check pasted rows', 'Revisar filas pegadas')}
          </button>
          <button type="button" className="btn link" onClick={loadExample}>
            {tr('Try an example', 'Probar un ejemplo')}
          </button>
        </div>
        {work && (
          <div className="saved-note">
            <p className="small muted">
              {tr('Your work is saved in this browser.', 'Su trabajo se guarda en este navegador.')} <strong>{work.name}</strong>
            </p>
            <button
              type="button"
              className="btn ghost small-btn"
              onClick={() => {
                reset();
                setPaste('');
              }}
            >
              {tr('Start over', 'Empezar de nuevo')}
            </button>
          </div>
        )}
      </aside>

      <section className="panel output" aria-label={tr('Results', 'Resultados')}>
        {error && (
          <div className="notice error" role="alert">
            {error}
          </div>
        )}
        {!work && !error && (
          <div className="empty">
            <h2>{tr('Check and fix your listings', 'Revise y corrija sus viviendas')}</h2>
            <p className="muted">
              {tr(
                'Upload a file, or click "Try an example", to see what needs fixing. You can fix most problems right here, then download the corrected file.',
                'Suba un archivo o haga clic en "Probar un ejemplo" para ver qué hay que corregir. Puede corregir la mayoría aquí mismo y descargar el archivo corregido.',
              )}
            </p>
          </div>
        )}
        {work && (
          <IssuesEditor
            index={index}
            resource={work.resource}
            records={work.records}
            textValues={work.textValues}
            fileBase={work.name}
            onChange={(records) => setWork({ ...work, records })}
          />
        )}
      </section>
    </div>
  );
}
