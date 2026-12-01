import { useEffect, useMemo, useState } from 'react';
import {
  STANDARD_TIERS,
  checkHousehold,
  estimateProfileFromMedian,
  limitTables,
  toCsv,
  validateProfile,
  type AreaProfile,
} from '@access-to-housing-data/core';
import { download } from '../util';
import { loadSavedProfile, saveProfile } from '../profile-store';
import { useTr } from '../i18n';
import { Term } from '../Term';
import { useAudio } from '../audio/AudioProvider';

const SIZES = [1, 2, 3, 4, 5, 6, 7, 8];
const money = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;
const blank = (): AreaProfile => ({ areaName: '', year: new Date().getFullYear(), veryLow50: [], source: 'hud-published' });

export function IncomeLimits() {
  const tr = useTr();
  const [fileError, setFileError] = useState<string | null>(null);
  const [p, setP] = useState<AreaProfile>(() => loadSavedProfile() ?? blank());
  const [showOptional, setShowOptional] = useState(!!(p.extremelyLow30 || p.low80));
  const [median, setMedian] = useState('');
  const [size, setSize] = useState(3);
  const [income, setIncome] = useState('');
  const [saved, setSaved] = useState(false);
  const errors = validateProfile(p);
  const ready = errors.length === 0;
  const tables = useMemo(() => (ready ? limitTables(p) : null), [p, ready]);
  const household = ready && income ? checkHousehold(p, size, Number(income)) : null;
  const audio = useAudio();
  useEffect(() => {
    if (ready) audio.moment('income-ready');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  useEffect(() => {
    if (!household) return;
    const t = setTimeout(() => audio.moment('income-check'), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!household]);

  const setTable = (key: 'veryLow50' | 'extremelyLow30' | 'low80', i: number, v: string) =>
    setP((cur) => {
      const t = [...((cur[key] as number[] | undefined) ?? Array(8).fill(undefined))];
      t[i] = v === '' ? (undefined as unknown as number) : Number(v);
      const allBlank = t.every((x) => x === undefined || Number.isNaN(x));
      return { ...cur, source: key === 'veryLow50' ? 'hud-published' : cur.source, [key]: key !== 'veryLow50' && allBlank ? undefined : t };
    });

  const tableRow = (key: 'veryLow50' | 'extremelyLow30' | 'low80', label: string) => (
    <tr>
      <th scope="row">{label}</th>
      {SIZES.map((n, i) => (
        <td key={n}>
          <input
            type="number"
            min={0}
            step={50}
            inputMode="numeric"
            aria-label={`${label}, ${n} ${n === 1 ? tr('person', 'persona') : tr('people', 'personas')}`}
            value={(p[key] as number[] | undefined)?.[i] ?? ''}
            onChange={(e) => setTable(key, i, e.target.value)}
          />
        </td>
      ))}
    </tr>
  );

  const loadFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const next = JSON.parse(await f.text()) as AreaProfile;
      if (validateProfile(next).length) throw new Error('not a valid income limits file');
      setP(next);
      setFileError(null);
    } catch (e) {
      setFileError(`${tr("Couldn't read that file", 'No se pudo leer ese archivo')}: ${(e as Error).message}`);
    }
  };

  return (
    <div className="kit">
      <section className="panel">
        <div className="output-head">
          <h2 style={{ margin: 0 }}>1. {tr("Your area's income limits", 'Límites de ingreso de su área')}</h2>
          <div className="row">
            <label className="btn as-label">
              {tr('Load saved file', 'Cargar archivo guardado')}
              <input type="file" accept="application/json,.json" hidden onChange={(e) => void loadFile(e.target.files?.[0])} />
            </label>
            <button type="button" className="btn link" onClick={() => setP({ ...estimateProfileFromMedian(98000, tr('Example area (not real)', 'Área de ejemplo (no real)'), new Date().getFullYear()) })}>
              {tr('Try an example', 'Probar un ejemplo')}
            </button>
          </div>
        </div>
        <p className="small muted">
          {tr("Copy the numbers from HUD's income limits table for your county or metro area (", 'Copie los números de la tabla de límites de ingreso de HUD para su condado o área metropolitana (')}
          <a href="https://www.huduser.gov/portal/datasets/il.html" target="_blank" rel="noreferrer">
            HUD Income Limits
          </a>
          {tr('; for tax credit properties, the ', '; para propiedades con crédito fiscal, los límites ')}
          <a href="https://www.huduser.gov/portal/datasets/mtsp.html" target="_blank" rel="noreferrer">
            MTSP limits
          </a>
          ). {tr('You only need the 50% row. Everything stays in this browser.', 'Solo necesita la fila del 50%. Todo se queda en este navegador.')}
        </p>
        <div className="row">
          <label className="field grow">
            {tr('Area name', 'Nombre del área')}
            <input type="text" value={p.areaName} placeholder={tr('e.g. St. Louis County, MO', 'p. ej. Condado de St. Louis, MO')} onChange={(e) => setP({ ...p, areaName: e.target.value })} />
          </label>
          <label className="field">
            {tr('Year', 'Año')}
            <input type="number" value={p.year} onChange={(e) => setP({ ...p, year: Number(e.target.value) })} />
          </label>
        </div>
        <div className="table-wrap">
          <table className="table limits-input">
            <thead>
              <tr>
                <th scope="col">{tr('People in household', 'Personas en el hogar')}</th>
                {SIZES.map((n) => (
                  <th key={n}>{n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableRow('veryLow50', tr('50% (Very Low) — required', '50% (Muy bajo) — obligatorio'))}
              {showOptional && tableRow('extremelyLow30', tr('30% (Extremely Low)', '30% (Extremadamente bajo)'))}
              {showOptional && tableRow('low80', tr('80% (Low)', '80% (Bajo)'))}
            </tbody>
          </table>
        </div>
        <div className="row">
          <button className="btn link" onClick={() => setShowOptional((v) => !v)}>
            {showOptional ? tr('Hide optional 30% and 80% rows', 'Ocultar filas opcionales de 30% y 80%') : tr('Add the published 30% and 80% rows (optional, more exact)', 'Agregar las filas publicadas de 30% y 80% (opcional, más exacto)')}
          </button>
        </div>
        <details>
          <summary>{tr("Don't have HUD's table? Estimate from the area median income", '¿No tiene la tabla de HUD? Estime con el ingreso medio del área')}</summary>
          <div className="row">
            <label className="field">
              <Term id="AMI">{tr('Area median family income (4 people)', 'Ingreso medio familiar del área (4 personas)')}</Term>
              <input type="number" min={0} step={100} value={median} onChange={(e) => setMedian(e.target.value)} placeholder="e.g. 98000" />
            </label>
            <button className="btn" disabled={!median} onClick={() => setP(estimateProfileFromMedian(Number(median), p.areaName || 'Estimated area', p.year))}>
              {tr('Estimate the 50% row', 'Estimar la fila del 50%')}
            </button>
          </div>
          <p className="small muted">{tr("Estimates use HUD's household-size adjustments. Official limits include caps and floors, so use HUD's table when you can.", 'Los estimados usan los ajustes de HUD por tamaño del hogar. Los límites oficiales incluyen topes y mínimos, así que use la tabla de HUD cuando pueda.')}</p>
        </details>
        {fileError && (
          <div className="notice error small" role="alert">
            {fileError}
          </div>
        )}
        {!ready && p.veryLow50.length > 0 && <div className="notice warn small">{errors.join(' ')}</div>}
        {ready && (
          <div className="row">
            <button
              className="btn primary"
              onClick={() => {
                saveProfile(p);
                audio.sfx('save');
                audio.moment('step3-saved');
                setSaved(true);
                setTimeout(() => setSaved(false), 1800);
              }}
            >
              {saved ? tr('Saved in this browser', 'Guardado en este navegador') : tr('Save for the finder', 'Guardar para el buscador')}
            </button>
            <button className="btn" onClick={() => download(`income-limits-${(p.areaName || 'area').replace(/\W+/g, '-').toLowerCase()}-${p.year}.json`, JSON.stringify(p, null, 2), 'application/json')}>
              {tr('Download as a file', 'Descargar como archivo')}
            </button>
            {p.source === 'estimate' && <span className="pill warning">{tr('Estimated, not HUD published', 'Estimado, no publicado por HUD')}</span>}
          </div>
        )}
      </section>

      {ready && tables && (
        <>
          <section className="panel">
            <h2>2. {tr('Check a household', 'Revisar un hogar')}</h2>
            <div className="row">
              <label className="field">
                {tr('People in household', 'Personas en el hogar')}
                <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
                  {SIZES.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                {tr('Yearly income before taxes', 'Ingreso anual antes de impuestos')}
                <input type="number" min={0} step={100} value={income} placeholder={tr('e.g. 38000', 'p. ej. 38000')} onChange={(e) => setIncome(e.target.value)} />
              </label>
            </div>
            {household && (
              <div className={`notice ${household.qualifiesFor.length ? 'good' : 'warn'}`}>
                <strong>
                  {tr('About', 'Alrededor del')} {Math.round(household.percentOfAmi)}% {tr('of', 'del')} <Term id="AMI">{tr('area median income', 'ingreso medio del área')}</Term>.
                </strong>{' '}
                {household.qualifiesFor.length
                  ? tr(
                      `Within the income limit for homes restricted at ${household.qualifiesFor.map((t) => `${t}%`).join(', ')} AMI.`,
                      `Está dentro del límite de ingreso para viviendas restringidas al ${household.qualifiesFor.map((t) => `${t}%`).join(', ')} AMI.`,
                    )
                  : tr('Above the 80% AMI limit used by most programs.', 'Por encima del límite del 80% AMI que usan la mayoría de los programas.')}{' '}
                {tr('Always confirm with the property or program.', 'Confirme siempre con la propiedad o el programa.')}
                <div className="row no-print" style={{ marginTop: 8 }}>
                  <button type="button" className="btn small-btn" onClick={() => window.print()}>
                    {tr('Print for client', 'Imprimir para el cliente')}
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="panel">
            <div className="output-head">
              <h2 style={{ margin: 0 }}>3. <Term id="income-limit">{tr('Income limits by household size', 'Límites de ingreso por tamaño del hogar')}</Term></h2>
              <button
                className="btn"
                onClick={() =>
                  download(
                    'income-and-rent-limits.csv',
                    toCsv([
                      ...tables.income.map((r) => ({ table: 'Income limit', tier: `${r.percentAmi}% AMI`, ...Object.fromEntries(r.bySize.map((v, i) => [`${i + 1} person`, v])) })),
                      ...tables.rent.map((r) => ({ table: 'Max rent', tier: `${r.percentAmi}% AMI`, ...Object.fromEntries(r.byBedrooms.map((v, i) => [i === 0 ? 'Studio' : `${i} BR`, v])) })),
                    ]),
                    'text/csv',
                  )
                }
              >
                {tr('Download tables (CSV)', 'Descargar tablas (CSV)')}
              </button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">{tr('Income limit', 'Límite de ingreso')}</th>
                    {SIZES.map((n) => (
                      <th key={n} className="num">
                        {n} {n === 1 ? tr('person', 'persona') : tr('people', 'personas')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tables.income.map((r) => (
                    <tr key={r.percentAmi}>
                      <th scope="row">{r.percentAmi}% AMI</th>
                      {r.bySize.map((v, i) => (
                        <td key={i} className="num">
                          {money(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small muted">
              {tr('60% is 1.2 times the 50% limit, the common tax credit rule ', 'El 60% es 1.2 veces el límite del 50%, la regla común de crédito fiscal ')}(<Term id="LIHTC">LIHTC</Term>).
              {!p.extremelyLow30 && tr(' 30% is shown as 0.6 times the 50% limit; HUD’s published 30% limits can be higher.', ' El 30% se muestra como 0.6 veces el límite del 50%; los límites publicados por HUD pueden ser más altos.')}
              {!p.low80 && tr(' 80% is shown as 1.6 times the 50% limit; HUD’s published 80% limits are capped and can be lower.', ' El 80% se muestra como 1.6 veces el límite del 50%; los límites publicados por HUD tienen tope y pueden ser más bajos.')}
            </p>
          </section>

          <section className="panel">
            <h2>4. {tr('Maximum rent by apartment size', 'Renta máxima por tamaño de vivienda')}</h2>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">{tr('Max rent', 'Renta máxima')}</th>
                    {[tr('Studio', 'Estudio'), tr('1 bedroom', '1 recámara'), tr('2 bedrooms', '2 recámaras'), tr('3 bedrooms', '3 recámaras'), tr('4 bedrooms', '4 recámaras')].map((b) => (
                      <th key={b} className="num">
                        {b}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tables.rent.map((r) => (
                    <tr key={r.percentAmi}>
                      <th scope="row">{r.percentAmi}% AMI</th>
                      {r.byBedrooms.map((v, i) => (
                        <td key={i} className="num">
                          {money(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small muted">
              {tr('Rent = 30% of the income limit for 1 person (studio) or 1.5 people per bedroom, divided by 12. If tenants pay utilities, subtract the ', 'Renta = 30% del límite de ingreso para 1 persona (estudio) o 1.5 personas por recámara, dividido entre 12. Si el inquilino paga servicios, reste la ')}
              <Term id="utility-allowance">{tr('utility allowance', 'asignación para servicios')}</Term>.{' '}
              {tr('Programs can publish different limits; use theirs when they differ. Tiers shown: ', 'Los programas pueden publicar límites distintos; use los suyos si difieren. Niveles: ')}
              {STANDARD_TIERS.join('%, ')}% AMI.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
