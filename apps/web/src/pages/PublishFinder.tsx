import { useState } from 'react';
import { sampleAffordableListings, type DataRecord } from '@access-to-housing-data/core';
import { FileDrop } from '../FileDrop';
import { FinderPublisher } from '../FinderPublisher';
import { useTr } from '../i18n';
import { usePersistentState } from '../storage';

export function PublishFinder() {
  const tr = useTr();
  const [data, setData, reset] = usePersistentState<{ name: string; records: DataRecord[] } | null>('finder-homes', null);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <p className="notice small">
        {tr('Starting from scratch? The ', '¿Empieza desde cero? La ')}
        <a href="#/publish">{tr('guided version', 'versión guiada')}</a>
        {tr(' walks you through adding, fixing and publishing your homes.', ' le ayuda a agregar, corregir y publicar sus viviendas.')}
      </p>
      <FinderPublisher
        records={data?.records ?? []}
        before={
          <>
            <h2 className="panel-title">{tr('Your homes', 'Sus viviendas')}</h2>
            <FileDrop
              onLoad={(t) => {
                setError(null);
                setData({ name: t.name, records: t.records });
              }}
              onError={setError}
            />
            <div className="row wrap">
              <button type="button" className="btn link" onClick={() => setData({ name: tr('example homes (fictional)', 'viviendas de ejemplo (ficticias)'), records: sampleAffordableListings() })}>
                {tr('Try an example', 'Probar un ejemplo')}
              </button>
              {data && (
                <button type="button" className="btn ghost small-btn" onClick={reset}>
                  {tr('Start over', 'Empezar de nuevo')}
                </button>
              )}
            </div>
            {data && (
              <p className="small">
                <strong>{data.records.length}</strong> {tr('homes from', 'viviendas de')} {data.name}
              </p>
            )}
            {error && (
              <div className="notice error small" role="alert">
                {error}
              </div>
            )}
          </>
        }
      />
    </>
  );
}
