/**
 * Monthly housing cost and affordability, using HUD's standard cost-burden measure:
 * more than 30% of income on housing = cost-burdened; more than 50% = severely cost-burdened.
 * Source: HUD PD&R, https://www.huduser.gov/portal/node/5796
 * Estimates only. Not financial advice.
 */
import type { DataRecord } from './types.js';

export type CostMode = 'rent' | 'buy';

export interface CostInput {
  mode: CostMode;
  /** Gross annual household income before taxes. */
  householdIncomeAnnual: number;
  /** Monthly rent (rent mode). */
  rentMonthly?: number;
  /** Purchase price (buy mode). */
  price?: number;
  downPayment?: number;
  /** Annual interest rate as a percent, e.g. 6.5. */
  interestRatePct?: number;
  termYears?: number;
  propertyTaxAnnual?: number;
  insuranceAnnual?: number;
  /** Monthly HOA / condo / association fee. */
  hoaMonthly?: number;
  /** Utilities the household pays itself (electric, gas, water, etc.). */
  utilitiesMonthly?: number;
  /** Mortgage insurance or other required monthly housing costs. */
  otherMonthly?: number;
}

export type BurdenLevel = 'affordable' | 'cost-burdened' | 'severely-cost-burdened';

export interface CostResult {
  lines: Array<{ label: string; monthly: number }>;
  totalMonthly: number;
  incomeMonthly: number;
  /** Share of income spent on housing, 0–100+. Null when income is zero. */
  percentOfIncome: number | null;
  level: BurdenLevel | null;
  /** The most this household can spend monthly and stay at or under 30% of income. */
  affordableMonthlyAt30: number;
  summary: string;
}

const n = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
const money = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;

/** Standard fixed-rate mortgage payment (principal + interest). */
export function monthlyMortgagePayment(principal: number, annualRatePct: number, years: number): number {
  if (principal <= 0 || years <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  const count = years * 12;
  return r === 0 ? principal / count : (principal * r) / (1 - (1 + r) ** -count);
}

export function burdenLevel(percent: number): BurdenLevel {
  return percent > 50 ? 'severely-cost-burdened' : percent > 30 ? 'cost-burdened' : 'affordable';
}

export function calculateMonthlyCost(input: CostInput, lang: 'en' | 'es' = 'en'): CostResult {
  const es = lang === 'es';
  const lines: CostResult['lines'] = [];
  if (input.mode === 'rent') {
    lines.push({ label: es ? 'Renta' : 'Rent', monthly: n(input.rentMonthly) });
  } else {
    const loan = Math.max(0, n(input.price) - n(input.downPayment));
    lines.push({ label: es ? 'Hipoteca (capital e intereses)' : 'Mortgage (principal and interest)', monthly: monthlyMortgagePayment(loan, n(input.interestRatePct), n(input.termYears) || 30) });
    lines.push({ label: es ? 'Impuesto predial' : 'Property tax', monthly: n(input.propertyTaxAnnual) / 12 });
    lines.push({ label: es ? 'Seguro de vivienda' : 'Home insurance', monthly: n(input.insuranceAnnual) / 12 });
  }
  if (n(input.hoaMonthly)) lines.push({ label: es ? 'Cuota de la asociación (HOA)' : 'HOA / association fee', monthly: n(input.hoaMonthly) });
  lines.push({ label: es ? 'Servicios que usted paga' : 'Utilities you pay', monthly: n(input.utilitiesMonthly) });
  if (n(input.otherMonthly)) lines.push({ label: es ? 'Otros costos de vivienda' : 'Other housing costs', monthly: n(input.otherMonthly) });

  const totalMonthly = lines.reduce((a, l) => a + l.monthly, 0);
  const incomeMonthly = n(input.householdIncomeAnnual) / 12;
  const percentOfIncome = incomeMonthly > 0 ? (totalMonthly / incomeMonthly) * 100 : null;
  const level = percentOfIncome === null ? null : burdenLevel(percentOfIncome);
  const affordableMonthlyAt30 = incomeMonthly * 0.3;

  const summary = es
    ? percentOfIncome === null
      ? `Costo estimado de vivienda: ${money(totalMonthly)} al mes. Agregue el ingreso del hogar para ver si es asequible.`
      : level === 'affordable'
        ? `Alrededor del ${Math.round(percentOfIncome)}% del ingreso se destina a vivienda. Está dentro de la guía del 30%.`
        : level === 'cost-burdened'
          ? `Alrededor del ${Math.round(percentOfIncome)}% del ingreso se destina a vivienda. Más del 30% se considera carga de costo. Para quedarse en el 30%, el costo total debería ser de unos ${money(affordableMonthlyAt30)} al mes.`
          : `Alrededor del ${Math.round(percentOfIncome)}% del ingreso se destina a vivienda. Más del 50% se considera carga de costo severa. Para quedarse en el 30%, el costo total debería ser de unos ${money(affordableMonthlyAt30)} al mes.`
    : percentOfIncome === null
      ? `Estimated housing cost: ${money(totalMonthly)} a month. Add household income to see if it's affordable.`
      : level === 'affordable'
        ? `About ${Math.round(percentOfIncome)}% of income goes to housing. That's within the 30% guideline.`
        : level === 'cost-burdened'
          ? `About ${Math.round(percentOfIncome)}% of income goes to housing. Over 30% is considered cost-burdened. To stay at 30%, total housing costs would need to be about ${money(affordableMonthlyAt30)} a month.`
          : `About ${Math.round(percentOfIncome)}% of income goes to housing. Over 50% is considered severely cost-burdened. To stay at 30%, total housing costs would need to be about ${money(affordableMonthlyAt30)} a month.`;

  return { lines, totalMonthly, incomeMonthly, percentOfIncome, level, affordableMonthlyAt30, summary };
}

/** Pre-fills calculator inputs from a Property listing record. */
export function costInputFromListing(record: DataRecord): Partial<CostInput> {
  const num = (k: string) => (typeof record[k] === 'number' ? (record[k] as number) : undefined);
  const isLease = /lease/i.test(String(record.PropertyType ?? ''));
  const rentIncludes = Array.isArray(record.RentIncludes) ? (record.RentIncludes as string[]) : [];
  const assocFee = num('AssociationFee');
  const freq = String(record.AssociationFeeFrequency ?? 'Monthly');
  const hoaMonthly =
    assocFee === undefined ? undefined : /annual/i.test(freq) ? assocFee / 12 : /quarter/i.test(freq) ? assocFee / 3 : assocFee;
  const restricted = num('AH_RestrictedRent');
  return {
    mode: isLease ? 'rent' : 'buy',
    ...(isLease ? { rentMonthly: restricted ?? num('ListPrice') } : { price: num('ListPrice') }),
    propertyTaxAnnual: num('TaxAnnualAmount'),
    hoaMonthly,
    ...(rentIncludes.includes('All Utilities') ? { utilitiesMonthly: 0 } : {}),
  };
}
