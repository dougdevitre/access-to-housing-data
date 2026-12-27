import { useEffect, useMemo, useState } from 'react';
import { calculateMonthlyCost, type CostInput, type CostMode } from '@access-to-housing-data/core';
import { useTr, useUi } from '../i18n';
import { Term } from '../Term';
import { copyText } from '../util';
import { useAudio } from '../audio/AudioProvider';

const SHARE_KEYS: Array<keyof CostInput> = ['householdIncomeAnnual', 'rentMonthly', 'price', 'downPayment', 'interestRatePct', 'termYears', 'propertyTaxAnnual', 'insuranceAnnual', 'hoaMonthly', 'utilitiesMonthly', 'otherMonthly'];

/** Reads inputs from a shared link like #/costs?mode=rent&householdIncomeAnnual=42000 */
function readShared(): Partial<CostInput> {
  const q = window.location.hash.split('?')[1];
  if (!q) return {};
  const p = new URLSearchParams(q);
  const out: Partial<CostInput> = {};
  const mode = p.get('mode');
  if (mode === 'rent' || mode === 'buy') out.mode = mode;
  for (const k of SHARE_KEYS) {
    const n = Number(p.get(k));
    if (p.has(k) && Number.isFinite(n) && n >= 0) (out as Record<string, number>)[k] = n;
  }
  return out;
}

function shareLink(v: CostInput): string {
  const p = new URLSearchParams({ mode: v.mode });
  for (const k of SHARE_KEYS) if (v.mode === 'buy' || !['price', 'downPayment', 'interestRatePct', 'termYears', 'propertyTaxAnnual', 'insuranceAnnual'].includes(k)) {
    const val = v[k];
    if (typeof val === 'number') p.set(k, String(val));
  }
  return `${window.location.origin}/#/costs?${p.toString()}`;
}

const PREFILL_KEY = 'ahd-cost-prefill';
const money = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;

function readPrefill(): Partial<CostInput> {
  try {
    const raw = sessionStorage.getItem(PREFILL_KEY);
    if (raw) {
      sessionStorage.removeItem(PREFILL_KEY);
      return JSON.parse(raw) as Partial<CostInput>;
    }
  } catch {
    /* storage unavailable */
  }
  return {};
}

/** Lets another page send listing numbers into the calculator. */
export function sendToCalculator(input: Partial<CostInput>): void {
  try {
    sessionStorage.setItem(PREFILL_KEY, JSON.stringify(input));
  } catch {
    /* ignore */
  }
  window.location.hash = '#/costs';
}

const LEVEL_TEXT = {
  affordable: { en: 'Within the 30% guideline', es: 'Dentro de la guía del 30%', tone: 'good' },
  'cost-burdened': { en: 'Cost-burdened (over 30%)', es: 'Carga de costo (más del 30%)', tone: 'warn' },
  'severely-cost-burdened': { en: 'Severely cost-burdened (over 50%)', es: 'Carga de costo severa (más del 50%)', tone: 'bad' },
} as const;

export function CostCalculator() {
  const tr = useTr();
  const ui = useUi();
  const [copied, setCopied] = useState(false);
  const audio = useAudio();
  const [v, setV] = useState<CostInput>(() => ({
    mode: 'rent',
    householdIncomeAnnual: 42000,
    rentMonthly: 1100,
    utilitiesMonthly: 150,
    price: 200000,
    downPayment: 7000,
    interestRatePct: 6.5,
    termYears: 30,
    propertyTaxAnnual: 2400,
    insuranceAnnual: 1200,
    ...readPrefill(),
    ...readShared(),
  }));
  const r = useMemo(() => calculateMonthlyCost(v, ui), [v, ui]);
  const set = (k: keyof CostInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setV((cur) => ({ ...cur, [k]: e.target.value === '' ? undefined : Number(e.target.value) }));
  const num = (k: keyof CostInput, label: React.ReactNode, hint?: string, step = 1) => (
    <label className="field">
      <span>
        {label} {hint && <span className="muted small">{hint}</span>}
      </span>
      <input type="number" min={0} step={step} value={v[k] === undefined ? '' : String(v[k])} onChange={set(k)} inputMode="decimal" />
    </label>
  );
  const pct = r.percentOfIncome ?? 0;
  useEffect(() => {
    if (!r.level) return;
    const t = setTimeout(() => {
      const within = r.level === 'affordable';
      audio.sfx(within ? 'calc-within' : 'calc-over');
      audio.moment(within ? 'costs-within' : 'costs-over');
    }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.level]);
  const level = r.level ? LEVEL_TEXT[r.level] : null;

  return (
    <div className="two-col">
      <aside className="panel controls">
        <h2 className="panel-title">{tr('The home', 'La vivienda')}</h2>
        <div className="seg compact" role="radiogroup" aria-label={tr('Rent or buy', 'Rentar o comprar')}>
          {(['rent', 'buy'] as CostMode[]).map((m) => (
            <label key={m} className={v.mode === m ? 'seg-item active' : 'seg-item'}>
              <input type="radio" name="mode" checked={v.mode === m} onChange={() => setV((c) => ({ ...c, mode: m }))} />
              {m === 'rent' ? tr('Renting', 'Rentar') : tr('Buying', 'Comprar')}
            </label>
          ))}
        </div>
        <div style={{ height: 10 }} />
        {v.mode === 'rent' ? (
          num('rentMonthly', tr('Monthly rent', 'Renta mensual'))
        ) : (
          <>
            {num('price', tr('Home price', 'Precio de la vivienda'))}
            {num('downPayment', tr('Down payment', 'Enganche'))}
            {num('interestRatePct', tr('Interest rate (%)', 'Tasa de interés (%)'), undefined, 0.125)}
            {num('termYears', tr('Loan length (years)', 'Plazo del préstamo (años)'))}
            {num('propertyTaxAnnual', tr('Property tax per year', 'Impuesto predial por año'))}
            {num('insuranceAnnual', tr('Home insurance per year', 'Seguro de vivienda por año'))}
          </>
        )}
        {num('hoaMonthly', <Term id="HOA">{tr('HOA or condo fee per month', 'Cuota HOA o de condominio al mes')}</Term>, tr('if any', 'si aplica'))}
        {num('utilitiesMonthly', tr('Utilities you pay per month', 'Servicios que paga al mes'), tr('electric, gas, water, trash', 'luz, gas, agua, basura'))}
        {num('otherMonthly', tr('Other required costs per month', 'Otros costos obligatorios al mes'), tr('e.g. mortgage insurance, parking', 'p. ej. seguro hipotecario, estacionamiento'))}
        <h2 className="panel-title">{tr('The household', 'El hogar')}</h2>
        {num('householdIncomeAnnual', tr('Yearly household income', 'Ingreso anual del hogar'), tr('before taxes, everyone combined', 'antes de impuestos, de todos'))}
      </aside>

      <section className="panel output">
        <div className="cost-hero">
          <div>
            <div className="muted small">{tr('Estimated housing cost', 'Costo estimado de vivienda')}</div>
            <div className="cost-total">
              {money(r.totalMonthly)}
              <span className="muted small"> {tr('/ month', '/ mes')}</span>
            </div>
          </div>
          {level && (
            <div className={`stat ${level.tone}`}>
              <div className="stat-value">{Math.round(pct)}%</div>
              <div className="stat-label">{tr('of income', 'del ingreso')} · {level[ui]}</div>
            </div>
          )}
        </div>

        {r.percentOfIncome !== null && (
          <div className="burden-bar" aria-hidden="true">
            <div className="burden-fill" style={{ width: `${Math.min(100, pct)}%` }} data-level={r.level ?? ''} />
            <span className="burden-mark" style={{ left: '30%' }}>30%</span>
            <span className="burden-mark" style={{ left: '50%' }}>50%</span>
          </div>
        )}

        <p className="cost-summary">{r.summary}</p>

        <table className="table compact wrap">
          <tbody>
            {r.lines.map((l) => (
              <tr key={l.label}>
                <td>{l.label}</td>
                <td className="num">{money(l.monthly)}</td>
              </tr>
            ))}
            <tr>
              <td>
                <strong>{tr('Total per month', 'Total al mes')}</strong>
              </td>
              <td className="num">
                <strong>{money(r.totalMonthly)}</strong>
              </td>
            </tr>
            <tr>
              <td className="muted">{tr('Most this household can spend and stay at 30%', 'Lo máximo que este hogar puede gastar quedándose en el 30%')}</td>
              <td className="num muted">{money(r.affordableMonthlyAt30)}</td>
            </tr>
          </tbody>
        </table>

        <p className="small muted">
          {tr('Estimates only, not financial advice. The 30% and 50% levels follow HUD\'s definition of ', 'Solo son estimados, no asesoría financiera. Los niveles de 30% y 50% siguen la definición de HUD de ')}
          <Term id="cost-burden">{tr('cost-burdened', 'carga de costo')}</Term>{' '}
          (
          <a href="https://www.huduser.gov/portal/node/5796" target="_blank" rel="noreferrer">
            HUD User
          </a>
          ). {tr('Many affordable programs count rent plus a ', 'Muchos programas asequibles cuentan la renta más una ')}
          <Term id="utility-allowance">{tr('utility allowance', 'asignación para servicios')}</Term>.
        </p>

        <div className="row wrap no-print share-row">
          <button type="button" className="btn" onClick={() => {
            audio.sfx('print');
            window.print();
          }}>
            {tr('Print for client', 'Imprimir para el cliente')}
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={async () => {
              setCopied(await copyText(shareLink(v)));
              audio.sfx('copy');
              audio.moment('costs-link');
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? tr('Link copied', 'Enlace copiado') : tr('Copy a link with these numbers', 'Copiar enlace con estos números')}
          </button>
        </div>
        <p className="small muted no-print">
          {tr('The link includes the numbers you typed. Only share it with the person it is for.', 'El enlace incluye los números que escribió. Compártalo solo con la persona interesada.')}
        </p>
        <p className="print-only small">
          {tr('Prepared with the free monthly cost calculator at housing-data.dougdevitre.org on ', 'Preparado con la calculadora gratuita en housing-data.dougdevitre.org el ')}
          {new Date().toLocaleDateString(ui === 'es' ? 'es-US' : 'en-US')}.
        </p>
      </section>
    </div>
  );
}
