#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  CODEGEN_TARGETS,
  SchemaIndex,
  generateCode,
  generateMockRecords,
  parseCsv,
  scoreCompleteness,
  toCsv,
  validateRecords,
  type CodegenTarget,
  type DataRecord,
  type Schema,
} from '@access-to-housing-data/core';

const HELP = `ahd — tools for RESO Data Dictionary-compatible data

Usage:
  ahd codegen  --resource Property[,Member] --target <target> [--out file]
  ahd mock     --resource Property [--count 10] [--seed 42] [--fill 0.3] [--type Residential] [--format json|csv] [--out file]
  ahd validate --resource Property <file.json|file.csv> [--strict]
  ahd score    --resource Property <file.json|file.csv>
  ahd resources

Codegen targets: ${CODEGEN_TARGETS.map((t) => t.id).join(', ')}
Options:
  --schema <path>   Use a different schema.json (default: bundled)
  --strict          Exit non-zero on warnings as well as errors
`;

function loadSchema(path?: string): SchemaIndex {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = path ? [resolve(path)] : [resolve(here, '../schema.json'), resolve(here, '../../../data/schema.json')];
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error(`schema.json not found (looked in: ${candidates.join(', ')})`);
  return new SchemaIndex(JSON.parse(readFileSync(found, 'utf8')) as Schema);
}

function readRecords(file: string): { records: unknown[]; fromCsv: boolean } {
  const text = readFileSync(file, 'utf8');
  if (/\.csv$/i.test(file)) return { records: parseCsv(text), fromCsv: true };
  const json: unknown = JSON.parse(text);
  // Accept a bare array, a single object, or an OData envelope { value: [...] }.
  const records = Array.isArray(json)
    ? json
    : json && typeof json === 'object' && Array.isArray((json as { value?: unknown }).value)
      ? (json as { value: unknown[] }).value
      : [json];
  return { records, fromCsv: false };
}

function emit(text: string, out?: string): void {
  if (out) {
    writeFileSync(out, text);
    console.error(`Wrote ${out}`);
  } else process.stdout.write(text.endsWith('\n') ? text : `${text}\n`);
}

function main(argv: string[]): number {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      resource: { type: 'string', short: 'r' },
      target: { type: 'string', short: 't' },
      out: { type: 'string', short: 'o' },
      count: { type: 'string', short: 'n' },
      seed: { type: 'string' },
      fill: { type: 'string' },
      type: { type: 'string' },
      format: { type: 'string' },
      schema: { type: 'string' },
      strict: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [command, file] = positionals;
  if (!command || values.help) {
    console.log(HELP);
    return command ? 0 : 1;
  }
  const index = loadSchema(values.schema);
  const resource = values.resource ?? 'Property';

  switch (command) {
    case 'resources':
      for (const r of index.schema.resources) console.log(`${r.name.padEnd(28)} ${r.fieldCount} fields`);
      return 0;

    case 'codegen': {
      const target = (values.target ?? 'typescript') as CodegenTarget;
      if (!CODEGEN_TARGETS.some((t) => t.id === target)) throw new Error(`Unknown target "${target}"`);
      emit(generateCode(index, target, { resources: resource.split(',').map((s) => s.trim()) }), values.out);
      return 0;
    }

    case 'mock': {
      const records = generateMockRecords(index, resource, {
        count: values.count ? Number(values.count) : 10,
        seed: values.seed ? Number(values.seed) : 42,
        fillRate: values.fill ? Number(values.fill) : 0.3,
        propertyType: values.type,
      });
      emit(values.format === 'csv' ? toCsv(records) : JSON.stringify(records, null, 2), values.out);
      return 0;
    }

    case 'validate': {
      if (!file) throw new Error('Pass a .json or .csv file to validate');
      const { records, fromCsv } = readRecords(file);
      const issues = validateRecords(index, resource, records, { coerceStrings: fromCsv });
      for (const i of issues) {
        const where = i.recordIndex >= 0 ? `#${i.recordIndex + 1}` : '';
        console.log(`${i.severity.toUpperCase().padEnd(7)} ${where} ${i.field}: ${i.message}${i.suggestion ? ` → ${i.suggestion}` : ''}`);
      }
      const errors = issues.filter((i) => i.severity === 'error').length;
      const warnings = issues.filter((i) => i.severity === 'warning').length;
      console.log(`\n${records.length} records · ${errors} errors · ${warnings} warnings`);
      return errors || (values.strict && warnings) ? 1 : 0;
    }

    case 'score': {
      if (!file) throw new Error('Pass a .json or .csv file to score');
      const { records } = readRecords(file);
      let total = 0;
      records.forEach((r, n) => {
        const s = scoreCompleteness(index, resource, r as DataRecord);
        total += s.score;
        const missing = s.missingKeyFields.length ? ` missing: ${s.missingKeyFields.join(', ')}` : '';
        console.log(`#${n + 1} ${s.score} (${s.grade})${missing}`);
      });
      if (records.length) console.log(`\nAverage: ${Math.round(total / records.length)}`);
      return 0;
    }

    default:
      console.log(HELP);
      return 1;
  }
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (err) {
  console.error(`Error: ${(err as Error).message}`);
  process.exitCode = 1;
}
