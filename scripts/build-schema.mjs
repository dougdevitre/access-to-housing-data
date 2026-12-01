#!/usr/bin/env node
// Converts the dictionary spreadsheet into data/schema.json.
// Usage: node scripts/build-schema.mjs [path/to/RESODataDictionary-2.1.xlsx]
// The source .xlsx is NOT committed (see NOTICE.md); only the derived JSON is.
import readXlsxFile from 'read-excel-file/node';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(process.argv[2] ?? `${root}/source/RESODataDictionary-2.1.xlsx`);
const out = `${root}/data/schema.json`;

let sheets;
/** Reads a sheet into an array of objects keyed by header row. */
async function rows(sheetName) {
  sheets ??= await readXlsxFile(src);
  const data = sheets.find((s) => s.sheet === sheetName)?.data;
  if (!data) throw new Error(`Sheet "${sheetName}" not found in ${src}`);
  const header = data[0].map((h) => String(h ?? '').trim());
  return data.slice(1).map((row) => {
    const obj = {};
    header.forEach((h, i) => {
      if (!h) return;
      let v = row[i];
      if (v instanceof Date) v = v.toISOString().slice(0, 10);
      obj[h] = v === undefined || v === '' ? null : v;
    });
    return obj;
  });
}

const list = (v) => (v == null ? [] : String(v).split(',').map((s) => s.trim()).filter(Boolean));
const num = (v) => (v == null || v === '' ? null : Number(v));
const str = (v) => (v == null ? null : String(v).trim() || null);

const fields = (await rows('Fields'))
  .filter((r) => r.ResourceName && r.StandardName)
  .map((r) => ({
    resource: str(r.ResourceName),
    name: str(r.StandardName),
    displayName: str(r.DisplayName),
    definition: str(r.Definition),
    groups: list(r.Groups),
    type: str(r.SimpleDataType),
    sourceResource: str(r.SourceResource),
    maxLength: num(r.SugMaxLength),
    precision: num(r.SugMaxPrecision),
    synonyms: list(r.Synonyms),
    fr: str(r.FrenchCanadianDisplayName),
    es: str(r.SpanishDisplayName),
    status: str(r.ElementStatus) ?? 'Active',
    lookupName: str(r.LookupName),
    lookupStatus: str(r.LookupStatus),
    propertyTypes: list(r.PropertyTypes),
    addedInVersion: str(r.AddedInVersion),
    revisedDate: str(r.RevisedDate),
    wikiUrl: str(r.WikiPageUrl),
  }));

const lookups = {};
for (const r of (await rows('Lookups'))) {
  const name = str(r.LookupName);
  if (!name || r.StandardLookupValue == null) continue;
  (lookups[name] ??= []).push({
    value: str(r.StandardLookupValue),
    legacyValue: str(r.LegacyODataValue),
    definition: str(r.Definition),
    references: list(r.References),
    synonyms: list(r.Synonyms),
    fr: str(r.FrenchCanadianLookupValue),
    es: str(r.SpanishLookupValue),
    status: str(r.ElementStatus) ?? 'Active',
    addedInVersion: str(r.AddedInVersion),
  });
}

const changes = (await rows('Changes'))
  .filter((r) => r['Change Type'])
  .map((r) => ({
    changeType: str(r['Change Type']),
    elementType: str(r['Data Element Type']),
    resource: str(r.ResourceName),
    field: str(r.FieldName),
    lookupValue: str(r.LookupValue),
    attribute: str(r['Attribute Changed']),
    voteDate: str(r['Vote Date']),
    details: str(r['Additional Information / Change Details']),
    proposalUrl: str(r['Confluence Post']),
  }));

const counts = new Map();
for (const f of fields) counts.set(f.resource, (counts.get(f.resource) ?? 0) + 1);
const resources = [...counts].map(([name, fieldCount]) => ({ name, fieldCount })).sort((a, b) => b.fieldCount - a.fieldCount);

const versionRow = (await rows('Version Info')).find((r) => r['Version Type'] === 'DD Wiki Version');
const schema = {
  dictionaryVersion: String(versionRow?.['Version Data'] ?? '2.1'),
  generatedAt: new Date().toISOString().slice(0, 10),
  resources,
  fields,
  lookups,
  changes,
};

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(schema));
console.log(
  `Wrote ${out}: ${resources.length} resources, ${fields.length} fields, ` +
    `${Object.keys(lookups).length} lookup lists, ${changes.length} changes`,
);
