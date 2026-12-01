import { AFFORDABILITY_FIELDS, AFFORDABILITY_LOOKUPS, KEY_PROPERTY_FIELDS, toCsv } from '@access-to-housing-data/core';
import { download } from '../util';

/** A fictional example row so people can see how a finished entry looks. */
export function affordableTemplateRows(): Record<string, unknown>[] {
  const example: Record<string, unknown> = {
    ListingKey: 'example-0001',
    ListingId: 'SAMPLE-AH-1',
    StandardStatus: 'Active',
    PropertyType: 'Residential Lease',
    ListPrice: 875,
    StreetNumber: '1200',
    StreetName: 'Example',
    City: 'Sample City',
    StateOrProvince: 'MO',
    PostalCode: '63000',
    BedroomsTotal: 2,
    BathroomsTotalInteger: 1,
    LivingArea: 850,
    YearBuilt: 2019,
    PublicRemarks: 'Two-bedroom apartment with in-unit laundry, near a bus line. Income limits apply.',
    AH_IncomeRestrictedYN: true,
    AH_AffordabilityProgram: ['Low-Income Housing Tax Credit (LIHTC)'],
    AH_MaxIncomePercentAMI: 60,
    AH_RestrictedRent: 875,
    AH_UtilityAllowance: 95,
    AH_VouchersAcceptedYN: true,
    AH_AffordableUnitsCount: 48,
    AH_AccessibleUnitsCount: 5,
    AH_PopulationServed: ['General'],
    AH_WaitlistStatus: 'Waitlist Open',
    AH_ApplicationURL: 'https://example.org/apply',
    AH_ManagingOrganization: 'Example Community Housing (fictional)',
    AH_AffordabilityStartDate: '2019-07-01',
    AH_AffordabilityEndDate: '2049-06-30',
    AH_ResaleRestrictedYN: false,
  };
  const columns = [...KEY_PROPERTY_FIELDS.filter((k) => !['Latitude', 'Longitude', 'PhotosCount', 'ListAgentKey', 'ListOfficeKey', 'ModificationTimestamp', 'LotSizeArea'].includes(k)), ...AFFORDABILITY_FIELDS.map((f) => f.name)];
  return [Object.fromEntries(columns.map((c) => [c, example[c] ?? '']))];
}

export function AffordableKit() {
  const downloadTemplate = () => download('affordable-listings-template.csv', toCsv(affordableTemplateRows()), 'text/csv');

  return (
    <div className="kit">
      <div className="kit-grid">
        <a className="card" href="#/listing?affordable=1">
          <h3>1. Enter one home</h3>
          <p>Use "Write a listing" with the affordable-home switch turned on. It checks income limits, dates and voucher rules as you type.</p>
          <span className="card-cta">Write an affordable listing →</span>
        </a>
        <button className="card as-button" onClick={downloadTemplate}>
          <h3>2. Enter many homes</h3>
          <p>Download a spreadsheet template with every column and one example row. Fill it in with Excel or Google Sheets.</p>
          <span className="card-cta">Download the template (CSV) →</span>
        </button>
        <a className="card" href="#/validate">
          <h3>3. Check your spreadsheet</h3>
          <p>Upload the filled-in template to find mistakes, missing income limits and homes whose affordability ends soon.</p>
          <span className="card-cta">Check a file →</span>
        </a>
        <a className="card" href="#/costs">
          <h3>4. Show the true monthly cost</h3>
          <p>Estimate rent or mortgage plus utilities, taxes and fees, and compare it to a household's income.</p>
          <span className="card-cta">Monthly cost calculator →</span>
        </a>
      </div>

      <section className="panel">
        <h2>The affordability fields</h2>
        <p className="muted">
          The RESO Data Dictionary doesn't include fields for income-restricted or subsidized housing, so this project adds{' '}
          {AFFORDABILITY_FIELDS.length} of them. Their names start with <code>AH_</code> so they never clash with official fields.
          This is an open proposal from this project, not part of the RESO standard.
        </p>
        <div className="table-wrap">
          <table className="table wrap">
            <thead>
              <tr>
                <th>Column name</th>
                <th>What it means</th>
                <th>Type of answer</th>
              </tr>
            </thead>
            <tbody>
              {AFFORDABILITY_FIELDS.map((f) => (
                <tr key={f.name}>
                  <td>
                    <strong>{f.displayName}</strong>
                    <div>
                      <code>{f.name}</code>
                    </div>
                  </td>
                  <td className="small">{f.definition}</td>
                  <td className="small">
                    {plainType(f.type)}
                    {f.lookupName && AFFORDABILITY_LOOKUPS[f.lookupName] && (
                      <details>
                        <summary>See choices</summary>
                        <ul className="choices">
                          {AFFORDABILITY_LOOKUPS[f.lookupName]!.map((v) => (
                            <li key={v.value} title={v.definition ?? undefined}>
                              {v.value}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted">
          "Population Served" should be used only when a program legally designates the housing (for example, qualifying housing for
          older persons or HUD Section 811). Otherwise, describing who should live in a home can raise Fair Housing concerns.
        </p>
      </section>
    </div>
  );
}

function plainType(t: string | null): string {
  switch (t) {
    case 'Boolean':
      return 'Yes or No';
    case 'Number':
      return 'A number';
    case 'Date':
      return 'A date (2026-01-31)';
    case 'String List, Single':
      return 'One choice from a list';
    case 'String List, Multi':
      return 'One or more choices from a list';
    default:
      return 'Text';
  }
}
