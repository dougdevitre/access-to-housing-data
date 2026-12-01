/**
 * Income and rent limits from an area's HUD Very Low-Income (50% AMI) limits.
 *
 * Conventions (standard practice for LIHTC / Multifamily Tax Subsidy Projects):
 *  - 60% limit = 1.2 × the 50% limit; other percentages scale from the 50% limit (pct / 50).
 *  - Published 30% (extremely low) and 80% (low) limits can be entered and are used as-is,
 *    because HUD applies caps and floors to those tiers.
 *  - Max rent = 30% of the income limit for the unit's imputed household size
 *    (1 person for a studio, 1.5 persons per bedroom), divided by 12. A utility allowance,
 *    if any, comes out of this amount.
 * Estimates only; use the figures your program or allocating agency publishes.
 */

/** HUD's family-size adjustments relative to a 4-person household (1–8 persons). */
export const HUD_FAMILY_SIZE_FACTORS = [0.7, 0.8, 0.9, 1, 1.08, 1.16, 1.24, 1.32] as const;

export interface AreaProfile {
  /** e.g. "St. Louis County, MO" */
  areaName: string;
  /** Fiscal year of the limits, e.g. 2026 */
  year: number;
  /** HUD Very Low-Income (50% AMI) limits for 1–8 persons. Required. */
  veryLow50: number[];
  /** Optional published Extremely Low-Income (30%) limits for 1–8 persons. */
  extremelyLow30?: number[];
  /** Optional published Low-Income (80%) limits for 1–8 persons. */
  low80?: number[];
  /** "hud-published" when typed from HUD's table; "estimate" when derived from a median. */
  source: 'hud-published' | 'estimate';
  notes?: string;
}

export const STANDARD_TIERS = [30, 50, 60, 80] as const;

const isValidTable = (t: unknown): t is number[] =>
  Array.isArray(t) && t.length === 8 && t.every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0);

export function validateProfile(p: AreaProfile): string[] {
  const errors: string[] = [];
  if (!isValidTable(p.veryLow50)) errors.push('Enter all eight 50% (Very Low-Income) limits, for 1 to 8 people.');
  else if (p.veryLow50.some((v, i) => i > 0 && v < p.veryLow50[i - 1]!)) errors.push('The 50% limits should go up as household size goes up.');
  if (p.extremelyLow30 && !isValidTable(p.extremelyLow30)) errors.push('The 30% limits need all eight household sizes, or leave them all blank.');
  if (p.low80 && !isValidTable(p.low80)) errors.push('The 80% limits need all eight household sizes, or leave them all blank.');
  return errors;
}

/** Estimates 50% limits from a 4-person area median family income (rounded up to the nearest $50, as HUD does). */
export function estimateProfileFromMedian(medianFamilyIncome4: number, areaName = 'Estimated area', year = new Date().getFullYear()): AreaProfile {
  const base = medianFamilyIncome4 * 0.5;
  return {
    areaName,
    year,
    veryLow50: HUD_FAMILY_SIZE_FACTORS.map((f) => Math.ceil((base * f) / 50) * 50),
    source: 'estimate',
    notes: 'Estimated from the area median. HUD applies caps and floors, so official limits can differ.',
  };
}

/** Factor relative to 4 persons for any household size (HUD adds 8% per person above 8). */
function sizeFactor(size: number): number {
  if (size <= 8) return HUD_FAMILY_SIZE_FACTORS[Math.max(1, Math.round(size)) - 1]!;
  return 1.32 + 0.08 * (Math.round(size) - 8);
}

/** Income limit for a whole-number household size at a given % of AMI. */
export function incomeLimit(p: AreaProfile, percentAmi: number, householdSize: number): number {
  const size = Math.max(1, Math.round(householdSize));
  const table = (t: number[] | undefined) => (size <= 8 ? t?.[size - 1] : t ? (t[3]! * sizeFactor(size)) : undefined);
  if (percentAmi === 30 && p.extremelyLow30) return Math.round(table(p.extremelyLow30)!);
  if (percentAmi === 80 && p.low80) return Math.round(table(p.low80)!);
  const vli = table(p.veryLow50)!;
  return Math.round(vli * (percentAmi / 50));
}

/** Imputed household size for rent limits: studio = 1, otherwise 1.5 persons per bedroom. */
export const imputedHouseholdSize = (bedrooms: number) => (bedrooms <= 0 ? 1 : 1.5 * bedrooms);

/** Income limit for a possibly fractional household size (e.g. 1.5 averages the 1- and 2-person limits). */
export function incomeLimitImputed(p: AreaProfile, percentAmi: number, size: number): number {
  const lo = Math.floor(size);
  const hi = Math.ceil(size);
  return lo === hi ? incomeLimit(p, percentAmi, lo) : (incomeLimit(p, percentAmi, lo) + incomeLimit(p, percentAmi, hi)) / 2;
}

/** Maximum monthly gross rent (including any utility allowance) for a unit restricted at percentAmi. */
export function maxRent(p: AreaProfile, percentAmi: number, bedrooms: number): number {
  return Math.floor((incomeLimitImputed(p, percentAmi, imputedHouseholdSize(bedrooms)) * 0.3) / 12);
}

export interface HouseholdCheck {
  /** Household income as a percent of area median for its size. */
  percentOfAmi: number;
  /** Standard tiers the household is at or under. */
  qualifiesFor: number[];
  summary: string;
}

/** Where a household falls relative to the area's income limits. */
export function checkHousehold(p: AreaProfile, householdSize: number, annualIncome: number): HouseholdCheck {
  const median = incomeLimit(p, 50, householdSize) * 2;
  const percentOfAmi = median > 0 ? (annualIncome / median) * 100 : 0;
  const qualifiesFor = STANDARD_TIERS.filter((t) => annualIncome <= incomeLimit(p, t, householdSize));
  const pct = Math.round(percentOfAmi);
  const summary = qualifiesFor.length
    ? `This household earns about ${pct}% of the area median for its size. It is within the income limit for homes restricted at ${qualifiesFor
        .map((t) => `${t}%`)
        .join(', ')} AMI.`
    : `This household earns about ${pct}% of the area median for its size, which is above the 80% AMI limit used by most programs.`;
  return { percentOfAmi, qualifiesFor, summary };
}

/** Income and rent tables for display or export. */
export function limitTables(p: AreaProfile, tiers: number[] = [...STANDARD_TIERS]) {
  return {
    income: tiers.map((t) => ({ percentAmi: t, bySize: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => incomeLimit(p, t, n)) })),
    rent: tiers.map((t) => ({ percentAmi: t, byBedrooms: [0, 1, 2, 3, 4].map((b) => maxRent(p, t, b)) })),
  };
}
