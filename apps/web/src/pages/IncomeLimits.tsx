import { useMemo, useState } from 'react';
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

const SIZES = [1, 2, 3, 4, 5, 6, 7, 8];
const money = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;
const blank = (): AreaProfile => ({ areaName: '', year: new Date().getFullYear(), veryLow50: [], source: 'hud-published' });

export function IncomeLimits() {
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
            aria-label={`${label}, ${n} ${n === 1 ? 'person' : 'people'}`}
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
    } catch (e) {
      alert(`Couldn't read that file: ${(e as Error).message}`);
    }
  };

  return (
    <div className="kit">
      <section className="panel">
        <div className="output-head">
          <h2 style={{ margin: 0 }}>1. Your area's income limits</h2>
          <div className="row">
            <label className="btn as-label">
              Load saved file
              <input type="file" accept="application/json,.json" hidden onChange={(e) => void loadFile(e.target.files?.[0])} />
            </label>
            <button className="btn link" onClick={() => setP({ ...estimateProfileFromMedian(98000, 'Sample area (not real)', new Date().getFullYear()) })}>
              Try sample numbers
            </button>
          </div>
        </div>
        <p className="small muted">
          Copy the numbers from HUD's income limits table for your county or metro area (
          <a href="https://www.huduser.gov/portal/datasets/il.html" target="_blank" rel="noreferrer">
            HUD Income Limits
          </a>
          ; for tax credit properties, the{' '}
          <a href="https://www.huduser.gov/portal/datasets/mtsp.html" target="_blank" rel="noreferrer">
            MTSP limits
          </a>
          ). You only need the 50% row. Everything stays in this browser.
        </p>
        <div className="row">
          <label className="field grow">
            Area name
            <input type="text" value={p.areaName} placeholder="e.g. St. Louis County, MO" onChange={(e) => setP({ ...p, areaName: e.target.value })} />
          </label>
          <label className="field">
            Year
            <input type="number" value={p.year} onChange={(e) => setP({ ...p, year: Number(e.target.value) })} />
          </label>
        </div>
        <div className="table-wrap">
          <table className="table limits-input">
            <thead>
              <tr>
                <th>People in household</th>
                {SIZES.map((n) => (
                  <th key={n}>{n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableRow('veryLow50', '50% (Very Low) — required')}
              {showOptional && tableRow('extremelyLow30', '30% (Extremely Low)')}
              {showOptional && tableRow('low80', '80% (Low)')}
            </tbody>
          </table>
        </div>
        <div className="row">
          <button className="btn link" onClick={() => setShowOptional((v) => !v)}>
            {showOptional ? 'Hide optional 30% and 80% rows' : 'Add the published 30% and 80% rows (optional, more exact)'}
          </button>
        </div>
        <details>
          <summary>Don't have HUD's table? Estimate from the area median income</summary>
          <div className="row">
            <label className="field">
              Area median family income (4 people)
              <input type="number" min={0} step={100} value={median} onChange={(e) => setMedian(e.target.value)} placeholder="e.g. 98000" />
            </label>
            <button className="btn" disabled={!median} onClick={() => setP(estimateProfileFromMedian(Number(median), p.areaName || 'Estimated area', p.year))}>
              Estimate the 50% row
            </button>
          </div>
          <p className="small muted">Estimates use HUD's household-size adjustments. Official limits include caps and floors, so use HUD's table when you can.</p>
        </details>
        {!ready && p.veryLow50.length > 0 && <div className="notice warn small">{errors.join(' ')}</div>}
        {ready && (
          <div className="row">
            <button
              className="btn primary"
              onClick={() => {
                saveProfile(p);
                setSaved(true);
                setTimeout(() => setSaved(false), 1800);
              }}
            >
              {saved ? 'Saved in this browser' : 'Save for the finder'}
            </button>
            <button className="btn" onClick={() => download(`income-limits-${(p.areaName || 'area').replace(/\W+/g, '-').toLowerCase()}-${p.year}.json`, JSON.stringify(p, null, 2), 'application/json')}>
              Download as a file
            </button>
            {p.source === 'estimate' && <span className="pill warning">Estimated, not HUD published</span>}
          </div>
        )}
      </section>

      {ready && tables && (
        <>
          <section className="panel">
            <h2>2. Check a household</h2>
            <div className="row">
              <label className="field">
                People in household
                <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
                  {SIZES.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                Yearly income before taxes
                <input type="number" min={0} step={100} value={income} placeholder="e.g. 38000" onChange={(e) => setIncome(e.target.value)} />
              </label>
            </div>
            {household && (
              <div className={`notice ${household.qualifiesFor.length ? 'good' : 'warn'}`}>
                <strong>About {Math.round(household.percentOfAmi)}% of area median income.</strong> {household.summary.replace(/^This household earns about \d+% of the area median for its size\. ?/, '')}
              </div>
            )}
          </section>

          <section className="panel">
            <div className="output-head">
              <h2 style={{ margin: 0 }}>3. Income limits by household size</h2>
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
                Download tables (CSV)
              </button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Income limit</th>
                    {SIZES.map((n) => (
                      <th key={n} className="num">
                        {n} {n === 1 ? 'person' : 'people'}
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
              60% is 1.2 times the 50% limit, the common tax credit (LIHTC) rule.
              {!p.extremelyLow30 && ' 30% is shown as 0.6 times the 50% limit; HUD’s published 30% limits can be higher.'}
              {!p.low80 && ' 80% is shown as 1.6 times the 50% limit; HUD’s published 80% limits are capped and can be lower.'}
            </p>
          </section>

          <section className="panel">
            <h2>4. Maximum rent by apartment size</h2>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Max rent</th>
                    {['Studio', '1 bedroom', '2 bedrooms', '3 bedrooms', '4 bedrooms'].map((b) => (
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
              Rent = 30% of the income limit for 1 person (studio) or 1.5 people per bedroom, divided by 12. If tenants pay utilities, subtract the
              utility allowance. Programs can publish different limits; use theirs when they differ. Tiers shown: {STANDARD_TIERS.join('%, ')}% AMI.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
