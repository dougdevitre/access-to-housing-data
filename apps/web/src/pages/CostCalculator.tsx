import { useMemo, useState } from 'react';
import { calculateMonthlyCost, type CostInput, type CostMode } from '@access-to-housing-data/core';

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
  affordable: { label: 'Within the 30% guideline', tone: 'good' },
  'cost-burdened': { label: 'Cost-burdened (over 30%)', tone: 'warn' },
  'severely-cost-burdened': { label: 'Severely cost-burdened (over 50%)', tone: 'bad' },
} as const;

export function CostCalculator() {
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
  }));
  const r = useMemo(() => calculateMonthlyCost(v), [v]);
  const set = (k: keyof CostInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setV((cur) => ({ ...cur, [k]: e.target.value === '' ? undefined : Number(e.target.value) }));
  const num = (k: keyof CostInput, label: string, hint?: string, step = 1) => (
    <label className="field">
      {label} {hint && <span className="muted small">{hint}</span>}
      <input type="number" min={0} step={step} value={v[k] === undefined ? '' : String(v[k])} onChange={set(k)} inputMode="decimal" />
    </label>
  );
  const pct = r.percentOfIncome ?? 0;
  const level = r.level ? LEVEL_TEXT[r.level] : null;

  return (
    <div className="two-col">
      <aside className="panel controls">
        <h2 className="panel-title">The home</h2>
        <div className="seg compact" role="radiogroup" aria-label="Rent or buy">
          {(['rent', 'buy'] as CostMode[]).map((m) => (
            <label key={m} className={v.mode === m ? 'seg-item active' : 'seg-item'}>
              <input type="radio" name="mode" checked={v.mode === m} onChange={() => setV((c) => ({ ...c, mode: m }))} />
              {m === 'rent' ? 'Renting' : 'Buying'}
            </label>
          ))}
        </div>
        <div style={{ height: 10 }} />
        {v.mode === 'rent' ? (
          num('rentMonthly', 'Monthly rent')
        ) : (
          <>
            {num('price', 'Home price')}
            {num('downPayment', 'Down payment')}
            {num('interestRatePct', 'Interest rate (%)', undefined, 0.125)}
            {num('termYears', 'Loan length (years)')}
            {num('propertyTaxAnnual', 'Property tax per year')}
            {num('insuranceAnnual', 'Home insurance per year')}
          </>
        )}
        {num('hoaMonthly', 'HOA or condo fee per month', 'if any')}
        {num('utilitiesMonthly', 'Utilities you pay per month', 'electric, gas, water, trash')}
        {num('otherMonthly', 'Other required costs per month', 'e.g. mortgage insurance, parking')}
        <h2 className="panel-title">The household</h2>
        {num('householdIncomeAnnual', 'Yearly household income', 'before taxes, everyone combined')}
      </aside>

      <section className="panel output">
        <div className="cost-hero">
          <div>
            <div className="muted small">Estimated housing cost</div>
            <div className="cost-total">
              {money(r.totalMonthly)}
              <span className="muted small"> / month</span>
            </div>
          </div>
          {level && (
            <div className={`stat ${level.tone}`}>
              <div className="stat-value">{Math.round(pct)}%</div>
              <div className="stat-label">of income · {level.label}</div>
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

        <table className="table compact">
          <tbody>
            {r.lines.map((l) => (
              <tr key={l.label}>
                <td>{l.label}</td>
                <td className="num">{money(l.monthly)}</td>
              </tr>
            ))}
            <tr>
              <td>
                <strong>Total per month</strong>
              </td>
              <td className="num">
                <strong>{money(r.totalMonthly)}</strong>
              </td>
            </tr>
            <tr>
              <td className="muted">Most this household can spend and stay at 30%</td>
              <td className="num muted">{money(r.affordableMonthlyAt30)}</td>
            </tr>
          </tbody>
        </table>

        <p className="small muted">
          Estimates only, not financial advice. The 30% and 50% levels follow HUD's definition of cost-burdened and severely
          cost-burdened households (
          <a href="https://www.huduser.gov/portal/node/5796" target="_blank" rel="noreferrer">
            HUD User
          </a>
          ). Many affordable programs count rent plus a utility allowance.
        </p>
      </section>
    </div>
  );
}
