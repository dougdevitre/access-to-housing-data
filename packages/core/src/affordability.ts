/**
 * Affordability add-on: local fields for income-restricted and subsidized housing, which the
 * RESO Data Dictionary 2.1 does not include. Names use the "AH_" prefix so they never collide
 * with current or future standard fields. This is this project's proposal, not a RESO standard.
 */
import type { DataRecord, FieldDef, LookupValue, Schema } from './types.js';
import type { Issue } from './validate.js';

export const AFFORDABILITY_ADDON = 'Affordability add-on 0.1';
const GROUP = 'Affordability';

function field(
  name: string,
  displayName: string,
  type: FieldDef['type'],
  definition: string,
  extra: Partial<FieldDef> = {},
): FieldDef {
  return {
    resource: 'Property',
    name,
    displayName,
    definition,
    groups: [GROUP],
    type,
    sourceResource: null,
    maxLength: type === 'String' ? 255 : null,
    precision: null,
    synonyms: [],
    fr: null,
    es: null,
    status: 'Active',
    lookupName: null,
    lookupStatus: null,
    propertyTypes: [],
    addedInVersion: null,
    revisedDate: null,
    wikiUrl: null,
    extension: AFFORDABILITY_ADDON,
    ...extra,
  };
}

const lookup = (value: string, definition: string): LookupValue => ({
  value,
  legacyValue: null,
  definition,
  references: [],
  synonyms: [],
  fr: null,
  es: null,
  status: 'Active',
  addedInVersion: null,
});

export const AFFORDABILITY_LOOKUPS: Record<string, LookupValue[]> = {
  AH_AffordabilityProgram: [
    lookup('Low-Income Housing Tax Credit (LIHTC)', 'Rental built or rehabbed with federal housing tax credits; rents and incomes are capped.'),
    lookup('HOME Investment Partnerships', 'Federal HOME funds used to build, buy or rehab affordable housing.'),
    lookup('Community Development Block Grant (CDBG)', 'Federal CDBG funds used for housing in the project.'),
    lookup('Public Housing', 'Owned and run by a public housing agency.'),
    lookup('Project-Based Voucher or Section 8', 'Rental assistance tied to the unit; the tenant pays about 30% of income.'),
    lookup('Section 202 (Older Adults)', 'HUD program for very low-income households age 62 and older.'),
    lookup('Section 811 (People with Disabilities)', 'HUD program for very low-income adults with disabilities.'),
    lookup('USDA Rural Housing', 'USDA Rural Development rental or homeownership program.'),
    lookup('Inclusionary Zoning', 'Affordable units required or encouraged by local zoning in a market-rate development.'),
    lookup('Community Land Trust', 'The land is held by a nonprofit; the home is sold with long-term resale limits.'),
    lookup('Deed-Restricted Homeownership', 'For-sale home with recorded income and resale limits.'),
    lookup('Down Payment Assistance Eligible', 'Buyers may qualify for a local or state down payment assistance program.'),
    lookup('Habitat for Humanity', 'Home built or repaired with Habitat for Humanity.'),
    lookup('Other Local Program', 'Another city, county, state or nonprofit program. Describe it in AH_ProgramNotes.'),
  ],
  AH_WaitlistStatus: [
    lookup('Available Now', 'A unit is available and applications are being accepted.'),
    lookup('Waitlist Open', 'No unit is available now, but you can join the waitlist.'),
    lookup('Waitlist Closed', 'The waitlist is not accepting new applications.'),
    lookup('Lottery', 'Applicants are chosen by lottery during an application window.'),
  ],
  AH_PopulationServed: [
    lookup('General', 'Open to any income-eligible household.'),
    lookup('Older Adults 55+', 'Housing for older persons (55+) that meets the federal exemption requirements.'),
    lookup('Older Adults 62+', 'Housing for older persons (62+) that meets the federal exemption requirements.'),
    lookup('People with Disabilities', 'Program-designated supportive housing for people with disabilities.'),
    lookup('Veterans', 'Program-designated housing for veterans (for example, HUD-VASH).'),
    lookup('People Experiencing Homelessness', 'Program-designated permanent supportive or rapid rehousing units.'),
    lookup('Youth Aging Out of Foster Care', 'Program-designated housing for young adults leaving foster care.'),
  ],
};

export const AFFORDABILITY_FIELDS: FieldDef[] = [
  field('AH_IncomeRestrictedYN', 'Income Restricted', 'Boolean', 'Yes if a household must be under an income limit to rent or buy this home.'),
  field('AH_AffordabilityProgram', 'Affordability Program', 'String List, Multi', 'The program(s) that make this home affordable.', {
    lookupName: 'AH_AffordabilityProgram',
    lookupStatus: 'Open with Enumerations',
  }),
  field('AH_ProgramNotes', 'Program Notes', 'String', 'Plain-language notes about the program, eligibility or how to apply.', { maxLength: 1024 }),
  field(
    'AH_MaxIncomePercentAMI',
    'Maximum Income (% of Area Median Income)',
    'Number',
    'The highest household income allowed, as a percent of Area Median Income (AMI). For example, 60 means a household must earn 60% of AMI or less.',
    { maxLength: 3 },
  ),
  field('AH_RestrictedRent', 'Restricted Monthly Rent', 'Number', 'The most the household can be charged each month under the program, before any utility allowance.', {
    maxLength: 9,
    precision: 2,
  }),
  field('AH_UtilityAllowance', 'Utility Allowance (Monthly)', 'Number', 'The monthly amount the program assumes for tenant-paid utilities.', {
    maxLength: 7,
    precision: 2,
  }),
  field('AH_VouchersAcceptedYN', 'Housing Vouchers Accepted', 'Boolean', 'Yes if the owner accepts Housing Choice Vouchers (Section 8) and other rental assistance.'),
  field('AH_AffordableUnitsCount', 'Number of Affordable Units', 'Number', 'How many units in the property are income-restricted.', { maxLength: 6 }),
  field('AH_AccessibleUnitsCount', 'Number of Accessible Units', 'Number', 'How many units are built for people with mobility, hearing or vision disabilities.', { maxLength: 6 }),
  field('AH_PopulationServed', 'Population Served', 'String List, Multi', 'Program-designated groups this housing serves. Use only when a program legally designates the housing.', {
    lookupName: 'AH_PopulationServed',
    lookupStatus: 'Locked with Enumerations',
  }),
  field('AH_WaitlistStatus', 'Availability / Waitlist', 'String List, Single', 'Whether you can apply now, join a waitlist, or must wait for a lottery.', {
    lookupName: 'AH_WaitlistStatus',
    lookupStatus: 'Locked with Enumerations',
  }),
  field('AH_ApplicationURL', 'How to Apply (Link)', 'String', 'A web page where people can learn how to apply.', { maxLength: 2048 }),
  field('AH_ManagingOrganization', 'Managing Organization', 'String', 'The housing authority, nonprofit or company that takes applications.'),
  field('AH_AffordabilityStartDate', 'Affordability Start Date', 'Date', 'When the income or rent limits began.'),
  field('AH_AffordabilityEndDate', 'Affordability End Date', 'Date', 'When the income or rent limits are scheduled to end, if known. Units nearing this date may need preservation.'),
  field('AH_ResaleRestrictedYN', 'Resale Restricted', 'Boolean', 'Yes if an owner must resell at a limited price or to an income-eligible buyer.'),
];

export const AFFORDABILITY_FIELD_NAMES = AFFORDABILITY_FIELDS.map((f) => f.name);

/** Returns a copy of the schema with the add-on fields and lookups included. */
export function withAffordabilityAddOn(schema: Schema): Schema {
  if (schema.fields.some((f) => f.extension === AFFORDABILITY_ADDON)) return schema;
  return {
    ...schema,
    fields: [...schema.fields, ...AFFORDABILITY_FIELDS],
    lookups: { ...schema.lookups, ...AFFORDABILITY_LOOKUPS },
    resources: schema.resources.map((r) => (r.name === 'Property' ? { ...r, fieldCount: r.fieldCount + AFFORDABILITY_FIELDS.length } : r)),
  };
}

/** Programs whose federal rules generally bar refusing households because they use a voucher. */
const VOUCHER_PROTECTED_PROGRAMS = ['Low-Income Housing Tax Credit (LIHTC)', 'HOME Investment Partnerships'];

/**
 * Cross-field checks for affordable listings. Returns validator-style issues.
 * `today` is injectable for testing.
 */
export function checkAffordability(record: DataRecord, recordIndex = 0, today = new Date()): Issue[] {
  const issues: Issue[] = [];
  const push = (field: string, severity: Issue['severity'], message: string, suggestion?: string) =>
    issues.push({ recordIndex, field, severity, code: 'AFFORDABILITY', message, ...(suggestion ? { suggestion } : {}) });
  const has = (k: string) => record[k] !== undefined && record[k] !== null && record[k] !== '' && !(Array.isArray(record[k]) && !(record[k] as unknown[]).length);
  const programs = Array.isArray(record.AH_AffordabilityProgram) ? (record.AH_AffordabilityProgram as string[]) : [];
  const restricted = record.AH_IncomeRestrictedYN === true;

  if (restricted && !has('AH_MaxIncomePercentAMI')) {
    push('AH_MaxIncomePercentAMI', 'warning', 'This home is income-restricted, but the income limit is missing. Applicants need it to know if they qualify.');
  }
  if (restricted && !has('AH_ApplicationURL') && !has('AH_ManagingOrganization')) {
    push('AH_ApplicationURL', 'warning', 'Add a link or the organization that takes applications, so people know how to apply.');
  }
  if (programs.length && !restricted && !programs.includes('Down Payment Assistance Eligible')) {
    push('AH_IncomeRestrictedYN', 'info', 'A program is listed but "Income Restricted" is not set to Yes. Check whether income limits apply.');
  }
  const ami = record.AH_MaxIncomePercentAMI;
  if (typeof ami === 'number' && (ami <= 0 || ami > 200)) {
    push('AH_MaxIncomePercentAMI', 'error', `Income limit should be a percent of Area Median Income between 1 and 200. This one is ${ami}.`);
  }
  if (typeof record.AH_RestrictedRent === 'number' && typeof record.ListPrice === 'number' && record.AH_RestrictedRent > record.ListPrice * 1.0001 && String(record.PropertyType ?? '').includes('Lease')) {
    push('AH_RestrictedRent', 'warning', 'The restricted rent is higher than the asking rent. Check both amounts.');
  }
  const start = typeof record.AH_AffordabilityStartDate === 'string' ? Date.parse(record.AH_AffordabilityStartDate) : NaN;
  const end = typeof record.AH_AffordabilityEndDate === 'string' ? Date.parse(record.AH_AffordabilityEndDate) : NaN;
  if (!Number.isNaN(start) && !Number.isNaN(end) && end <= start) {
    push('AH_AffordabilityEndDate', 'error', 'The affordability end date is before the start date.');
  }
  if (!Number.isNaN(end)) {
    const years = (end - today.getTime()) / (365.25 * 24 * 3600 * 1000);
    if (years < 0) push('AH_AffordabilityEndDate', 'warning', 'The affordability period has already ended. Confirm whether the limits still apply.');
    else if (years <= 5) push('AH_AffordabilityEndDate', 'info', `Affordability ends in about ${Math.max(1, Math.round(years))} year(s). This home may be at risk of becoming market-rate.`);
  }
  if (record.AH_VouchersAcceptedYN === false && programs.some((p) => VOUCHER_PROTECTED_PROGRAMS.includes(p))) {
    push(
      'AH_VouchersAcceptedYN',
      'warning',
      'Federal rules for LIHTC and HOME properties generally do not allow refusing applicants because they use a housing voucher. Check with the program administrator.',
    );
  }
  return issues;
}
