import { PROPERTY_TYPE_CODES, SchemaIndex } from './schema-index.js';
import type { DataRecord, FieldDef } from './types.js';

/**
 * Fields a buyer-facing Property listing is expected to have.
 * This list is this project's editorial choice, not part of the dictionary.
 */
export const KEY_PROPERTY_FIELDS = [
  'ListingKey',
  'ListingId',
  'StandardStatus',
  'PropertyType',
  'ListPrice',
  'StreetNumber',
  'StreetName',
  'City',
  'StateOrProvince',
  'PostalCode',
  'Latitude',
  'Longitude',
  'BedroomsTotal',
  'BathroomsTotalInteger',
  'LivingArea',
  'LotSizeArea',
  'YearBuilt',
  'PublicRemarks',
  'PhotosCount',
  'ListAgentKey',
  'ListOfficeKey',
  'ModificationTimestamp',
] as const;

export interface CompletenessResult {
  /** 0–100. 70% weight on key fields, 30% on other applicable fields. */
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  keyFilled: number;
  keyTotal: number;
  missingKeyFields: string[];
  otherFilled: number;
  otherApplicable: number;
  propertyTypeCode: string | null;
}

export function scoreCompleteness(index: SchemaIndex, resource: string, record: DataRecord): CompletenessResult {
  const typeValue = typeof record.PropertyType === 'string' ? record.PropertyType : null;
  const code = resource === 'Property' && typeValue ? (PROPERTY_TYPE_CODES[typeValue] ?? null) : null;

  const applies = (f: FieldDef) =>
    !code || f.propertyTypes.length === 0 || f.propertyTypes.includes(code);

  const scalar = index
    .fieldsFor(resource)
    .filter((f) => f.type !== 'Resource' && f.type !== 'Collection' && applies(f));

  const keyNames: readonly string[] =
    resource === 'Property'
      ? KEY_PROPERTY_FIELDS.filter((n) => {
          const f = index.field(resource, n);
          return !!f && applies(f);
        })
      : [index.keyField(resource)?.name].filter((n): n is string => !!n);

  const filled = (name: string) => {
    const v = record[name];
    return !(v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0));
  };

  const missingKeyFields = keyNames.filter((n) => !filled(n));
  const keyFilled = keyNames.length - missingKeyFields.length;
  const keySet = new Set(keyNames);
  const others = scalar.filter((f) => !keySet.has(f.name));
  const otherFilled = others.filter((f) => filled(f.name)).length;

  // "Other" fields: reaching ~25% of applicable fields earns full credit, since no
  // real listing fills every optional field.
  const keyPart = keyNames.length ? keyFilled / keyNames.length : 1;
  const otherPart = others.length ? Math.min(1, otherFilled / (others.length * 0.25)) : 1;
  const score = Math.round((keyPart * 0.7 + otherPart * 0.3) * 100);

  return {
    score,
    grade: score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F',
    keyFilled,
    keyTotal: keyNames.length,
    missingKeyFields,
    otherFilled,
    otherApplicable: others.length,
    propertyTypeCode: code,
  };
}
