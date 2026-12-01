/** Simple data types used by the dictionary's Fields sheet. */
export type SimpleDataType =
  | 'String'
  | 'String List, Single'
  | 'String List, Multi'
  | 'Number'
  | 'Timestamp'
  | 'Boolean'
  | 'Date'
  | 'Resource'
  | 'Collection';

export type Language = 'en' | 'fr' | 'es';

export interface FieldDef {
  resource: string;
  name: string;
  displayName: string | null;
  definition: string | null;
  groups: string[];
  type: SimpleDataType | null;
  /** For Resource/Collection fields: the related resource. */
  sourceResource: string | null;
  /** Suggested max length (strings) or total digits (numbers). */
  maxLength: number | null;
  /** Suggested decimal places for numbers. */
  precision: number | null;
  synonyms: string[];
  fr: string | null;
  es: string | null;
  status: string;
  lookupName: string | null;
  /** "Open", "Open with Enumerations", or "Locked with Enumerations". */
  lookupStatus: string | null;
  /** Property type codes the field applies to, e.g. RESI, COMS. */
  propertyTypes: string[];
  addedInVersion: string | null;
  revisedDate: string | null;
  wikiUrl: string | null;
  /** Set when the field comes from an add-on rather than the official dictionary. */
  extension?: string;
}

export interface LookupValue {
  value: string;
  legacyValue: string | null;
  definition: string | null;
  references: string[];
  synonyms: string[];
  fr: string | null;
  es: string | null;
  status: string;
  addedInVersion: string | null;
}

export interface ChangeRecord {
  changeType: string | null;
  elementType: string | null;
  resource: string | null;
  field: string | null;
  lookupValue: string | null;
  attribute: string | null;
  voteDate: string | null;
  details: string | null;
  proposalUrl: string | null;
}

export interface ResourceSummary {
  name: string;
  fieldCount: number;
}

export interface Schema {
  dictionaryVersion: string;
  generatedAt: string;
  resources: ResourceSummary[];
  fields: FieldDef[];
  lookups: Record<string, LookupValue[]>;
  changes: ChangeRecord[];
}

export type DataRecord = Record<string, unknown>;
