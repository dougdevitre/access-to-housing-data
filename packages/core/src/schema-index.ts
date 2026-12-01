import type { FieldDef, Language, LookupValue, Schema } from './types.js';

/** Fast lookups over a parsed schema. Build once and reuse. */
export class SchemaIndex {
  readonly schema: Schema;
  private readonly byResource = new Map<string, FieldDef[]>();
  private readonly byKey = new Map<string, FieldDef>();
  private readonly byLowerName = new Map<string, Map<string, FieldDef>>();

  constructor(schema: Schema) {
    this.schema = schema;
    for (const f of schema.fields) {
      const list = this.byResource.get(f.resource) ?? [];
      list.push(f);
      this.byResource.set(f.resource, list);
      this.byKey.set(`${f.resource}.${f.name}`, f);
      const lower = this.byLowerName.get(f.resource) ?? new Map<string, FieldDef>();
      lower.set(f.name.toLowerCase(), f);
      for (const s of f.synonyms) if (!lower.has(s.toLowerCase())) lower.set(s.toLowerCase(), f);
      this.byLowerName.set(f.resource, lower);
    }
  }

  get resourceNames(): string[] {
    return this.schema.resources.map((r) => r.name);
  }

  hasResource(resource: string): boolean {
    return this.byResource.has(resource);
  }

  fieldsFor(resource: string, opts: { includeInactive?: boolean } = {}): FieldDef[] {
    const all = this.byResource.get(resource) ?? [];
    return opts.includeInactive ? all : all.filter((f) => isActive(f.status));
  }

  field(resource: string, name: string): FieldDef | undefined {
    return this.byKey.get(`${resource}.${name}`);
  }

  /** Case-insensitive match on standard name or a listed synonym. */
  fieldLoose(resource: string, name: string): FieldDef | undefined {
    return this.byLowerName.get(resource)?.get(name.toLowerCase());
  }

  lookup(name: string | null | undefined): LookupValue[] {
    return name ? (this.schema.lookups[name] ?? []) : [];
  }

  /** The primary key field for a resource, by naming convention. */
  keyField(resource: string): FieldDef | undefined {
    if (resource === 'Property') return this.field(resource, 'ListingKey');
    const fields = this.fieldsFor(resource);
    return (
      this.field(resource, `${resource}Key`) ??
      this.field(resource, `${resource.replace(/s$/, '')}Key`) ??
      fields.find((f) => f.name.endsWith('Key') && f.type === 'String')
    );
  }

  /** Simple ranked search across names, display names, synonyms and definitions. */
  search(query: string, opts: { resource?: string; limit?: number } = {}): FieldDef[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const pool = opts.resource ? this.fieldsFor(opts.resource, { includeInactive: true }) : this.schema.fields;
    const scored: Array<[number, FieldDef]> = [];
    for (const f of pool) {
      const name = f.name.toLowerCase();
      const display = (f.displayName ?? '').toLowerCase();
      let s = 0;
      if (name === q) s = 100;
      else if (name.startsWith(q)) s = 60;
      else if (name.includes(q) || display.includes(q)) s = 40;
      else if (f.synonyms.some((x) => x.toLowerCase().includes(q))) s = 30;
      else if ((f.definition ?? '').toLowerCase().includes(q)) s = 10;
      if (s) scored.push([s, f]);
    }
    scored.sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name));
    return scored.slice(0, opts.limit ?? 200).map(([, f]) => f);
  }
}

export function isActive(status: string | null | undefined): boolean {
  return !status || !/deprecat|inactive|removed/i.test(status);
}

export function fieldLabel(f: FieldDef, lang: Language): string {
  if (lang === 'fr') return f.fr ?? f.displayName ?? f.name;
  if (lang === 'es') return f.es ?? f.displayName ?? f.name;
  return f.displayName ?? f.name;
}

export function lookupLabel(v: LookupValue, lang: Language): string {
  if (lang === 'fr') return v.fr ?? v.value;
  if (lang === 'es') return v.es ?? v.value;
  return v.value;
}

/** Map PropertyType lookup values to the dictionary's property type codes. */
export const PROPERTY_TYPE_CODES: Record<string, string> = {
  Residential: 'RESI',
  'Residential Lease': 'RLSE',
  'Residential Income': 'RINC',
  'Manufactured In Park': 'MOBI',
  Farm: 'FARM',
  'Commercial Sale': 'COMS',
  'Commercial Lease': 'COML',
  Land: 'LAND',
  'Business Opportunity': 'BUSO',
  'Commercial Real Estate': 'CRE',
};
