import { SchemaIndex } from './schema-index.js';
import type { DataRecord } from './types.js';

export type MatchReason = 'exact' | 'case' | 'synonym' | 'alias' | 'normalized' | 'display-name' | 'similar';

export interface MappingSuggestion {
  source: string;
  /** Standard field name, or null when no confident match was found. */
  target: string | null;
  /** 0–1. */
  confidence: number;
  reason: MatchReason | null;
  /** Other plausible targets, best first. */
  alternatives: string[];
}

/**
 * Common legacy MLS / CRM column names. This list is this project's editorial choice,
 * not part of the dictionary. Keys are normalized (lowercase, letters and digits only).
 */
export const COMMON_ALIASES: Record<string, Record<string, string>> = {
  Property: {
    price: 'ListPrice', listprice: 'ListPrice', askingprice: 'ListPrice', lp: 'ListPrice',
    soldprice: 'ClosePrice', saleprice: 'ClosePrice', sp: 'ClosePrice',
    beds: 'BedroomsTotal', bedrooms: 'BedroomsTotal', br: 'BedroomsTotal', bd: 'BedroomsTotal',
    baths: 'BathroomsTotalInteger', bathrooms: 'BathroomsTotalInteger', ba: 'BathroomsTotalInteger',
    fullbaths: 'BathroomsFull', halfbaths: 'BathroomsHalf',
    sqft: 'LivingArea', squarefeet: 'LivingArea', livingsqft: 'LivingArea', gla: 'LivingArea',
    lotsize: 'LotSizeArea', lotsqft: 'LotSizeSquareFeet', acres: 'LotSizeAcres', lotacres: 'LotSizeAcres',
    zip: 'PostalCode', zipcode: 'PostalCode', postal: 'PostalCode',
    state: 'StateOrProvince', st: 'StateOrProvince', county: 'CountyOrParish',
    address: 'UnparsedAddress', fulladdress: 'UnparsedAddress', streetaddress: 'UnparsedAddress',
    mls: 'ListingId', mlsnumber: 'ListingId', mlsid: 'ListingId', mlsno: 'ListingId', listingnumber: 'ListingId',
    status: 'StandardStatus', listingstatus: 'StandardStatus',
    type: 'PropertyType', proptype: 'PropertyType', subtype: 'PropertySubType', style: 'ArchitecturalStyle',
    remarks: 'PublicRemarks', description: 'PublicRemarks', publicremarks: 'PublicRemarks',
    privateremarks: 'PrivateRemarks', agentremarks: 'PrivateRemarks',
    lat: 'Latitude', lng: 'Longitude', lon: 'Longitude', long: 'Longitude',
    yearbuilt: 'YearBuilt', yrbuilt: 'YearBuilt', built: 'YearBuilt',
    dom: 'DaysOnMarket', daysonmarket: 'DaysOnMarket', cdom: 'CumulativeDaysOnMarket',
    listdate: 'ListingContractDate', listingdate: 'ListingContractDate',
    closedate: 'CloseDate', solddate: 'CloseDate',
    hoa: 'AssociationFee', hoafee: 'AssociationFee', hoadues: 'AssociationFee',
    taxes: 'TaxAnnualAmount', annualtaxes: 'TaxAnnualAmount',
    garage: 'GarageSpaces', garagespaces: 'GarageSpaces', stories: 'StoriesTotal', levels: 'Levels',
    photos: 'PhotosCount', photocount: 'PhotosCount', virtualtour: 'VirtualTourURLUnbranded',
    listagent: 'ListAgentFullName', agent: 'ListAgentFullName', agentname: 'ListAgentFullName',
    listoffice: 'ListOfficeName', office: 'ListOfficeName', brokerage: 'ListOfficeName',
    subdivision: 'SubdivisionName', neighborhood: 'SubdivisionName',
    schooldistrict: 'HighSchoolDistrict', parcel: 'ParcelNumber', apn: 'ParcelNumber', pin: 'ParcelNumber',
    updated: 'ModificationTimestamp', lastmodified: 'ModificationTimestamp', modified: 'ModificationTimestamp',
  },
  Member: {
    firstname: 'MemberFirstName', lastname: 'MemberLastName', name: 'MemberFullName', fullname: 'MemberFullName',
    email: 'MemberEmail', phone: 'MemberDirectPhone', mobile: 'MemberMobilePhone', cell: 'MemberMobilePhone',
    license: 'MemberStateLicense', licensenumber: 'MemberStateLicense', agentid: 'MemberMlsId', mlsid: 'MemberMlsId',
    office: 'OfficeName', officeid: 'OfficeMlsId',
  },
  Office: {
    name: 'OfficeName', phone: 'OfficePhone', email: 'OfficeEmail', officeid: 'OfficeMlsId', mlsid: 'OfficeMlsId',
    address: 'OfficeAddress1', city: 'OfficeCity', state: 'OfficeStateOrProvince', zip: 'OfficePostalCode',
  },
};

export const normalizeName = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Suggests a standard field for each source column. */
export function suggestMappings(index: SchemaIndex, resource: string, sourceColumns: string[]): MappingSuggestion[] {
  const fields = index.fieldsFor(resource);
  const byNorm = new Map(fields.map((f) => [normalizeName(f.name), f.name]));
  const byDisplay = new Map(fields.filter((f) => f.displayName).map((f) => [normalizeName(f.displayName!), f.name]));
  const aliases = COMMON_ALIASES[resource] ?? {};
  const used = new Set<string>();

  const results = sourceColumns.map((source): MappingSuggestion => {
    const norm = normalizeName(source);
    const hit = (target: string | undefined, confidence: number, reason: MatchReason) =>
      target && index.field(resource, target) ? { source, target, confidence, reason, alternatives: [] as string[] } : null;

    const direct =
      hit(index.field(resource, source)?.name, 1, 'exact') ??
      hit(fields.find((f) => f.name.toLowerCase() === source.toLowerCase())?.name, 0.97, 'case') ??
      hit(byNorm.get(norm), 0.92, 'normalized') ??
      hit(aliases[norm], 0.9, 'alias') ??
      hit(fields.find((f) => f.synonyms.some((s) => normalizeName(s) === norm))?.name, 0.85, 'synonym') ??
      hit(byDisplay.get(norm), 0.8, 'display-name');
    if (direct) return direct;

    // Token overlap with names and display names, as a last resort.
    const tokens = tokenize(source);
    const ranked = fields
      .map((f) => ({ name: f.name, score: overlap(tokens, tokenize(`${f.name} ${f.displayName ?? ''}`)) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.name.length - b.name.length)
      .slice(0, 4);
    const best = ranked[0];
    if (best && best.score >= 0.5) {
      return { source, target: best.name, confidence: Math.round(best.score * 0.7 * 100) / 100, reason: 'similar', alternatives: ranked.slice(1).map((r) => r.name) };
    }
    return { source, target: null, confidence: 0, reason: null, alternatives: ranked.map((r) => r.name) };
  });

  // If two columns map to the same target, keep the more confident one.
  const order = [...results].sort((a, b) => b.confidence - a.confidence);
  for (const r of order) {
    if (!r.target) continue;
    if (used.has(r.target)) {
      r.alternatives.unshift(r.target);
      r.target = null;
      r.confidence = 0;
      r.reason = null;
    } else used.add(r.target);
  }
  return results;
}

function tokenize(s: string): string[] {
  return s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1);
}

function overlap(a: string[], b: string[]): number {
  if (!a.length) return 0;
  const set = new Set(b);
  return a.filter((t) => set.has(t)).length / a.length;
}

/** Renames columns per mapping. Unmapped columns are dropped unless keepUnmapped is set. */
export function applyMapping(
  records: DataRecord[],
  mapping: Record<string, string | null>,
  opts: { keepUnmapped?: boolean } = {},
): DataRecord[] {
  return records.map((r) => {
    const out: DataRecord = {};
    for (const [k, v] of Object.entries(r)) {
      const target = mapping[k];
      if (target) out[target] = v;
      else if (opts.keepUnmapped) out[k] = v;
    }
    return out;
  });
}
