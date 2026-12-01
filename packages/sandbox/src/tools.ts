import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  AFFORDABILITY_FIELDS,
  AFFORDABILITY_LOOKUPS,
  calculateMonthlyCost,
  checkHousehold,
  limitTables,
  validateProfile,
  checkFairHousing,
  generateMockRecords,
  isActive,
  scoreCompleteness,
  suggestMappings,
  validateRecords,
  type DataRecord,
  type SchemaIndex,
} from '@access-to-housing-data/core';
import { MockStore, QueryError } from './store.js';

/** Registers all read-only tools on a new MCP server. Used by the stdio and HTTP entry points. */
export function createMcpServer(index: SchemaIndex, store: MockStore): McpServer {
  const server = new McpServer({ name: 'access-to-housing-data', version: '0.1.0' });
  const readOnly = { readOnlyHint: true, openWorldHint: false } as const;

  const json = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] });
  const fail = (message: string) => ({ content: [{ type: 'text' as const, text: message }], isError: true });

  server.registerTool(
    'search_fields',
    {
      description: 'Search RESO Data Dictionary fields by name, display name, synonym or definition.',
      inputSchema: { query: z.string().min(1).max(200), resource: z.string().optional(), limit: z.number().int().min(1).max(100).optional() },
      annotations: readOnly,
    },
    async ({ query, resource, limit }) =>
      json(index.search(query, { resource, limit: limit ?? 20 }).map((f) => ({ resource: f.resource, name: f.name, type: f.type, definition: f.definition }))),
  );

  server.registerTool(
    'get_field',
    {
      description: 'Get the full definition of one field, including its allowed lookup values.',
      inputSchema: { resource: z.string(), field: z.string() },
      annotations: readOnly,
    },
    async ({ resource, field }) => {
      const f = index.field(resource, field) ?? index.fieldLoose(resource, field);
      if (!f) return fail(`No field "${field}" on "${resource}".`);
      const values = index.lookup(f.lookupName).filter((v) => isActive(v.status));
      return json({ ...f, lookupValues: values.map((v) => ({ value: v.value, definition: v.definition })) });
    },
  );

  server.registerTool(
    'list_resources',
    { description: 'List all resources in the dictionary with field counts.', inputSchema: {}, annotations: readOnly },
    async () => json(index.schema.resources),
  );

  server.registerTool(
    'validate_records',
    {
      description:
        'Validate records against a resource: types, dates, lengths and lookup values, with suggested fixes. Property records may include AH_ affordability add-on fields, which are checked too.',
      inputSchema: { resource: z.string(), records: z.array(z.record(z.string(), z.unknown())).max(1000) },
      annotations: readOnly,
    },
    async ({ resource, records }) => {
      const issues = validateRecords(index, resource, records, { affordability: true });
      return json({
        errors: issues.filter((i) => i.severity === 'error').length,
        warnings: issues.filter((i) => i.severity === 'warning').length,
        issues: issues.slice(0, 500),
      });
    },
  );

  server.registerTool(
    'score_listing',
    {
      description: 'Score a Property record for completeness (0–100) and list missing key fields.',
      inputSchema: { record: z.record(z.string(), z.unknown()) },
      annotations: readOnly,
    },
    async ({ record }) => json(scoreCompleteness(index, 'Property', record as DataRecord)),
  );

  server.registerTool(
    'suggest_field_mappings',
    {
      description: 'Suggest standard field names for legacy column names (e.g. "Beds" → BedroomsTotal).',
      inputSchema: { resource: z.string().default('Property'), columns: z.array(z.string()).max(500) },
      annotations: readOnly,
    },
    async ({ resource, columns }) => json(suggestMappings(index, resource, columns)),
  );

  server.registerTool(
    'generate_mock_records',
    {
      description: 'Generate fictional, valid records for a resource. Same seed → same data.',
      inputSchema: {
        resource: z.string(),
        count: z.number().int().min(1).max(100).optional(),
        seed: z.number().int().optional(),
        propertyType: z.string().optional(),
      },
      annotations: readOnly,
    },
    async ({ resource, count, seed, propertyType }) => {
      if (!index.hasResource(resource)) return fail(`Unknown resource "${resource}".`);
      return json(generateMockRecords(index, resource, { count: count ?? 5, seed, propertyType }));
    },
  );

  server.registerTool(
    'query_mock_data',
    {
      description:
        "Query the sandbox's fictional dataset with OData-style options. Filter supports eq/ne/gt/ge/lt/le, contains(Field,'x'), and/or. Example filter: PropertyType eq 'Residential' and ListPrice le 400000",
      inputSchema: {
        resource: z.string(),
        filter: z.string().max(2000).optional(),
        select: z.string().optional(),
        orderby: z.string().optional(),
        top: z.number().int().min(1).max(200).optional(),
      },
      annotations: readOnly,
    },
    async ({ resource, filter, select, orderby, top }) => {
      try {
        return json(store.query(resource, { filter, select, orderby, top: top ?? 20 }));
      } catch (e) {
        return fail(e instanceof QueryError ? e.message : 'Query failed');
      }
    },
  );

  server.registerTool(
    'check_fair_housing',
    {
      description:
        'Educational check of listing or ad text for wording that HUD guidance says may indicate a preference or limitation. Not legal advice.',
      inputSchema: { text: z.string().max(20000) },
      annotations: readOnly,
    },
    async ({ text }) => json(checkFairHousing(text)),
  );

  server.registerTool(
    'list_affordability_fields',
    {
      description:
        "List this project's affordability add-on fields (AH_ prefix) for income-restricted and subsidized housing, with allowed choices. These are not part of the official RESO standard.",
      inputSchema: {},
      annotations: readOnly,
    },
    async () =>
      json(
        AFFORDABILITY_FIELDS.map((f) => ({
          name: f.name,
          label: f.displayName,
          type: f.type,
          definition: f.definition,
          choices: f.lookupName ? AFFORDABILITY_LOOKUPS[f.lookupName]?.map((v) => v.value) : undefined,
        })),
      ),
  );

  server.registerTool(
    'calculate_monthly_cost',
    {
      description:
        "Estimate a home's total monthly housing cost (rent or mortgage, taxes, insurance, HOA, utilities) and compare it with household income using HUD's 30% / 50% cost-burden levels. Estimates only; not financial advice.",
      inputSchema: {
        mode: z.enum(['rent', 'buy']),
        householdIncomeAnnual: z.number().min(0).max(100_000_000),
        rentMonthly: z.number().min(0).max(10_000_000).optional(),
        price: z.number().min(0).max(1_000_000_000).optional(),
        downPayment: z.number().min(0).max(1_000_000_000).optional(),
        interestRatePct: z.number().min(0).max(50).optional(),
        termYears: z.number().int().min(1).max(50).optional(),
        propertyTaxAnnual: z.number().min(0).max(100_000_000).optional(),
        insuranceAnnual: z.number().min(0).max(100_000_000).optional(),
        hoaMonthly: z.number().min(0).max(10_000_000).optional(),
        utilitiesMonthly: z.number().min(0).max(10_000_000).optional(),
        otherMonthly: z.number().min(0).max(10_000_000).optional(),
      },
      annotations: readOnly,
    },
    async (input) => json(calculateMonthlyCost(input)),
  );

  server.registerTool(
    'income_and_rent_limits',
    {
      description:
        "Given an area's HUD Very Low-Income (50% AMI) limits for 1–8 people, return income limits at 30/50/60/80% AMI and maximum rents for studios to 4 bedrooms (30% of income at 1.5 persons per bedroom; 60% = 1.2 × 50%, the LIHTC convention). Optionally check where a household falls. Estimates; programs may publish their own limits.",
      inputSchema: {
        veryLow50: z.array(z.number().positive().max(1_000_000)).length(8),
        areaName: z.string().max(200).optional(),
        year: z.number().int().min(2000).max(2100).optional(),
        householdSize: z.number().int().min(1).max(12).optional(),
        householdIncomeAnnual: z.number().min(0).max(100_000_000).optional(),
      },
      annotations: readOnly,
    },
    async ({ veryLow50, areaName, year, householdSize, householdIncomeAnnual }) => {
      const profile = { areaName: areaName ?? 'Area', year: year ?? new Date().getFullYear(), veryLow50, source: 'hud-published' as const };
      const errors = validateProfile(profile);
      if (errors.length) return fail(errors.join(' '));
      return json({
        ...limitTables(profile),
        household:
          householdSize && householdIncomeAnnual !== undefined ? checkHousehold(profile, householdSize, householdIncomeAnnual) : undefined,
      });
    },
  );

  return server;
}
