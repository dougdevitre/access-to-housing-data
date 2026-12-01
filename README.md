# Access To Housing Data

Free, open-source tools for real estate data that follows the **RESO Data Dictionary 2.1**:
explore every field, generate code, create realistic mock data, and validate listing files.
Everything runs in your browser, so the files you check never leave your computer.

Part of the **Access To** civic tech initiative.

> Not affiliated with, endorsed by, or certified by RESO. See [NOTICE.md](NOTICE.md).

## What's included

| Tool | Web | CLI | What it does |
|---|---|---|---|
| **Dictionary explorer** | ✅ | `ahd resources` | Browse 43 resources, 2,139 fields and 209 lookup lists. Search, filter by group, and switch labels between English, French (Canada) and Spanish. Shareable links to any field. |
| **Code generator** | ✅ | `ahd codegen` | TypeScript types, Zod schemas, PostgreSQL DDL, DynamoDB tables (AWS CDK) and OpenAPI 3.1 for any set of resources. |
| **Mock data generator** | ✅ | `ahd mock` | Seeded, repeatable, fully fictional records as JSON or CSV. Every record passes the validator. |
| **Validator** | ✅ | `ahd validate` | Checks types, dates, timestamps, suggested lengths and lookup values, and suggests fixes for typos and wrong capitalization. |
| **Completeness scorer** | ✅ | `ahd score` | Scores each record 0–100 on key listing fields, adjusted for property type (land isn't penalized for missing bedrooms). |

## Quick start

```bash
git clone https://github.com/dougdevitre/access-to-housing-data.git
cd access-to-housing-data
npm install
npm run build
npm run dev          # web app at http://localhost:5173
npm test             # unit tests
```

### CLI

```bash
node packages/cli/dist/cli.js codegen  -r Property,Member -t typescript -o types.ts
node packages/cli/dist/cli.js codegen  -r Property -t openapi -o openapi.json
node packages/cli/dist/cli.js mock     -r Property -n 100 --type Residential --format csv -o listings.csv
node packages/cli/dist/cli.js validate -r Property listings.csv      # exits 1 on errors
node packages/cli/dist/cli.js score    -r Property listings.json
```

Codegen targets: `typescript`, `zod`, `postgres`, `dynamodb-cdk`, `openapi`.

### Use the core library

```ts
import { SchemaIndex, validateRecords, generateMockRecords } from '@access-to-housing-data/core';
import schema from './data/schema.json' with { type: 'json' };

const index = new SchemaIndex(schema);
const issues = validateRecords(index, 'Property', [{ ListPrice: '$450k', PropertyType: 'residential' }]);
// → TYPE_MISMATCH on ListPrice; LOOKUP_CASE on PropertyType with suggestion "Residential"
```

## How validation works

| Severity | Meaning |
|---|---|
| **error** | Wrong type, invalid date or timestamp, or a value that isn't allowed in a *locked* lookup list. |
| **warning** | Over the *suggested* length or precision, wrong capitalization, a non-standard value in an *open* lookup list, or an inactive field. |
| **info** | A field that isn't in the dictionary. The standard allows local fields, so this is informational. |

CSV input is converted to each field's type first (`"250,000"` → `250000`, `yes` → `true`,
`"A,B"` → `["A","B"]`). CSV exports neutralize spreadsheet formula injection.

## Repository layout

```
access-to-housing-data/
├── data/schema.json          # derived from the RESO Data Dictionary (see NOTICE.md)
├── scripts/build-schema.mjs  # xlsx → schema.json
├── packages/
│   ├── core/                 # schema index, validator, scorer, mock data, codegen (no dependencies)
│   └── cli/                  # `ahd` command-line tool
└── apps/web/                 # React + Vite static site (Vercel-ready)
```

## Deploy to Vercel

1. In Vercel, choose **Add New → Project** and import this repository.
2. Leave the settings as detected. `vercel.json` sets the install command, build command,
   output folder (`apps/web/dist`) and security headers (strict CSP, HSTS, no framing).
3. Deploy. The site is fully static and needs no environment variables or secrets.

Vercel's free Hobby plan is for non-commercial use only; move to a paid plan before using
the site commercially.

## Security and privacy

- No backend, no accounts, no analytics, no cookies.
- Uploaded files are read with the browser's File API and processed locally; nothing is
  uploaded. Files are limited to 25 MB in the browser.
- Mock data is fictional: `example.com` emails, `555-01xx` phone numbers, invented names and places.
- The Content Security Policy blocks third-party scripts and outbound connections.

## Roadmap

- [x] Phase 1–3: core library, explorer, code generator, mock data, validator, completeness scorer
- [ ] Legacy-to-standard field mapper (map an MLS or CRM export's columns to standard names)
- [ ] Version diff and changelog viewer (built on the dictionary's change log, already in `schema.json`)
- [ ] Listing input wizard (forms generated from the dictionary)
- [ ] Certification study trainer (quizzes from field definitions)
- [ ] Local API sandbox + MCP server serving mock data
- [ ] Fair Housing language checker (educational, rule-based, citing HUD guidance)

## Contributing

Issues and pull requests are welcome. Please run `npm run typecheck && npm test` before
opening a PR.

## License

Source code: [MIT](LICENSE). RESO-derived content in `data/schema.json`: see [NOTICE.md](NOTICE.md).
