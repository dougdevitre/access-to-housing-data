# Access To Housing Data

<!-- BEGIN DISCLAIMER: synced from dougdevitre/access-to, edit it there -->
> [!IMPORTANT]
> **Educational information only.** Access to Housing Data is not legal, medical, mental health, financial or safety advice, and using it creates no professional relationship. **In danger now? Call 911. For crisis support, call or text 988.** Confirm anything important with the official source or a licensed professional. Read the full [disclaimer](DISCLAIMER.md).
<!-- END DISCLAIMER -->

Free, open-source tools for real estate data that follows the **RESO Data Dictionary 2.1**:
explore every field, generate code, create realistic mock data, and validate listing files.
Everything runs in your browser, so the files you check never leave your computer.

Part of the **Access To** civic tech initiative.

> Not affiliated with, endorsed by, or certified by RESO. See [NOTICE.md](NOTICE.md).

## Which tool should I use?

**Live site:** https://housing-data.dougdevitre.org (free, no account, your files stay on your computer)

Tools are grouped into four menus: **Listings & ads**, **Affordable housing**, **Data files** and **Developers**. The home page also has a "What do you want to do?" search. The interface is available in English and Spanish, has a larger-text option, and saves your work in your browser so a refresh doesn't lose it.

| If you want to… | Use | What you'll get |
|---|---|---|
| Go from a spreadsheet of affordable homes to a page on your website, step by step | **Publish affordable homes (guided)** | Four steps (add homes, fix problems, income limits, publish) with a progress bar; your progress is saved |
| Write a listing and make sure nothing important is missing | **Write a listing** | A completed listing with a 0–100 score and a list of what's still missing |
| Make sure an ad or description doesn't break Fair Housing rules | **Fair Housing check** | Risky phrases highlighted, with the reason and a suggested rewording |
| Publish income-restricted or subsidized homes in a standard format | **Affordable housing kit** | A spreadsheet template, an affordable mode in "Write a listing", and checks for income limits, vouchers and expiring affordability |
| Put a searchable list of your affordable homes on your website | **Publish a finder** | One self-contained web page residents can filter by rent, bedrooms, vouchers and accessibility, and use to check if they may qualify |
| Turn HUD's income limits into income and rent tables, or check a household's eligibility | **Income limits** | Limits at 30/50/60/80% AMI by household size, maximum rents by apartment size, and a household check |
| See what a home really costs each month and whether it fits a household's income | **Monthly cost calculator** | Total monthly cost and share of income, using HUD's 30% / 50% cost-burden levels; print for a client or share a link with the numbers |
| Find and fix mistakes in a spreadsheet of listings (Excel, CSV or JSON) | **Check a file** | Every problem labeled *Must fix*, *Should fix* or *FYI*; one-click safe fixes, inline editing, and a corrected Excel/CSV/JSON download |
| Rename your spreadsheet's columns ("Beds", "Zip") to standard names | **Match my columns** | A converted spreadsheet ready to import elsewhere |
| Find out what a field like "StandardStatus" means | **Look up a field** | A plain definition and the list of allowed choices, in English, French or Spanish |
| Learn the standard field names | **Practice quiz** | Multiple-choice practice with instant explanations |
| See what changed in the latest version of the standard | **What's changed** | A filterable list you can download |
| Get realistic but fake listings for testing or training | **Sample data** | A spreadsheet of made-up listings, agents and offices |
| (Developers) Generate code that matches the standard | **Code for developers** | TypeScript, Zod, SQL, DynamoDB or OpenAPI |

**Use it inside Claude:** in Claude, go to Settings → Connectors → Add custom connector and paste
`https://housing-data.dougdevitre.org/api/mcp`. Then just ask, for example: *"Check this listing
description for Fair Housing problems: …"*

## What's included (technical detail)

| Tool | Where | What it does |
|---|---|---|
| **Dictionary explorer** | Web, CLI, MCP | Browse 43 resources, 2,139 fields and 209 lookup lists. Search, filter by group, switch labels between English, French (Canada) and Spanish, and share a link to any field. |
| **Code generator** | Web, CLI | TypeScript types, Zod schemas, PostgreSQL DDL, DynamoDB tables (AWS CDK) and OpenAPI 3.1. |
| **Mock data generator** | Web, CLI, MCP | Seeded, repeatable, fully fictional records as JSON or CSV. Every record passes the validator. |
| **Validator + completeness score** | Web, CLI, MCP | Types, dates, timestamps, lengths and lookup values, with suggested fixes; 0–100 score adjusted for property type. |
| **Field mapper** | Web, MCP | Suggests standard fields for an MLS or CRM export's columns ("Beds" → `BedroomsTotal`), lets you adjust, and exports the mapping or converted data. |
| **Listing form** | Web | A listing input form generated from the dictionary for the chosen property type, with live validation, completeness score and a Fair Housing check on remarks. |
| **Fair Housing language checker** | Web, MCP | Educational, rule-based check of remarks and ads against HUD's advertising guidance. Not legal advice. |
| **Change log viewer** | Web | Filter and chart the dictionary's own change log by resource, change type and vote date. |
| **Study trainer** | Web | Multiple-choice practice generated from definitions, types and lookup values. Not an official certification exam. |
| **API sandbox** | Local | Read-only, OData-style API over linked fictional data (`$filter`, `$select`, `$orderby`, `$top`, `$skip`, `$count`). |
| **MCP server** | Local | Exposes search, field lookup, validation, scoring, mapping, mock data, sandbox queries and the Fair Housing check to AI assistants. |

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

### API sandbox

```bash
npm run sandbox                      # http://127.0.0.1:8787 (PORT, HOST, SANDBOX_COUNT, SANDBOX_SEED)
curl "http://127.0.0.1:8787/Property?\$top=5&\$select=ListingKey,ListPrice,City"
curl -G "http://127.0.0.1:8787/Property" \
  --data-urlencode "\$filter=PropertyType eq 'Residential' and ListPrice le 500000" \
  --data-urlencode '$orderby=ListPrice desc' --data-urlencode '$count=true'
```

Served resources: Property, Member, Office, OpenHouse, Media, Teams, Showing. Keys are linked
(each listing's `ListAgentKey` is a real Member in the sandbox). It binds to localhost only and
accepts GET requests only.

### Hosted MCP endpoint (add to Claude as a custom connector)

When deployed on Vercel, the same tools are served at `https://<your-domain>/api/mcp`
(also `/mcp`) using MCP's Streamable HTTP transport. It is stateless, read-only, needs no
login, and exposes only the public dictionary and fictional data.

In Claude: **Settings → Connectors → Add custom connector**, then paste the URL.

### Local MCP server (Claude Desktop, Claude Code and other MCP clients)

Build once (`npm run build`), then add to your client's MCP config:

```json
{
  "mcpServers": {
    "access-to-housing-data": {
      "command": "node",
      "args": ["/absolute/path/to/access-to-housing-data/packages/sandbox/dist/mcp.js"]
    }
  }
}
```

Tools: `search_fields`, `get_field`, `list_resources`, `validate_records`, `score_listing`,
`suggest_field_mappings`, `generate_mock_records`, `query_mock_data`, `check_fair_housing`,
`list_affordability_fields`, `calculate_monthly_cost`, `income_and_rent_limits`.
All are read-only.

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
│   ├── core/                 # schema index, validator, scorer, mock data, codegen, mapper,
│   │                         #   change log, quiz, Fair Housing checker (no runtime dependencies)
│   ├── cli/                  # `ahd` command-line tool
│   └── sandbox/              # local OData-style API + MCP server (fictional data)
└── apps/web/                 # React + Vite static site (Vercel-ready)
```

## Deploy to Vercel

1. In Vercel, choose **Add New → Project** and import this repository.
2. Leave the settings as detected. `vercel.json` sets the install and build commands; security
   headers (strict CSP, HSTS, no framing) are set in the generated `config.json`.
3. Deploy. No environment variables or secrets are needed. The build writes Vercel's Build
   Output API folder (`.vercel/output`): the static site plus one serverless function for the
   MCP endpoint (`scripts/vercel-output.mjs`).

Vercel's free Hobby plan is for non-commercial use only; move to a paid plan before using
the site commercially.

## Security and privacy

- No accounts, no analytics, no cookies. The only server code is the read-only MCP endpoint.
- Uploaded files are read with the browser's File API and processed locally; nothing is
  uploaded. Files are limited to 25 MB in the browser.
- Mock data is fictional: `example.com` emails, `555-01xx` phone numbers, invented names and places.
- The Content Security Policy blocks third-party scripts and outbound connections.

## Affordability add-on

The official dictionary has no fields for income-restricted housing, so this project adds 16
optional `AH_` fields (income limit as % of AMI, program, vouchers accepted, waitlist, how to
apply, affordability end date and more). They are clearly labeled as an add-on everywhere,
excluded from mock data and from code generation unless you opt in.
Full spec: [docs/affordability-addon.md](docs/affordability-addon.md).

## Affordable housing finder (publish to your own site)

`buildFinderHtml()` turns affordable listings into one self-contained HTML page:

- No outside requests, accounts or server. The agency hosts the file and can embed it with an iframe.
- Listing values are inserted as text only; links must be http(s). A Content-Security-Policy in the
  file allows only the finder's own script (by SHA-256 hash), with no inline event handlers.
- Optional eligibility check uses the area's income limits; what residents type never leaves their device.

## Income and rent limits

Enter the 50% (Very Low-Income) row from HUD's table for your area. The tool derives 60% as 1.2 × 50%
(the LIHTC convention), uses published 30% and 80% rows if you enter them, and computes maximum rents as
30% of the income limit at 1 person for a studio or 1.5 persons per bedroom, divided by 12. An estimate-from-median
mode uses HUD's household-size adjustments and is clearly labeled as an estimate.

## Fair Housing checker: scope and sources

The checker flags wording for **human review**. It is not legal advice and does not decide
whether an ad is lawful.

- **Likely issue** rules follow examples in HUD's *Guidance Regarding Advertisements Under
  §804(c) of the Fair Housing Act* (January 9, 1995): <https://www.hud.gov/sites/documents/doc_7784.pdf>
- Phrases that guidance describes as acceptable ("master bedroom", "family room",
  "walking distance", "wheelchair ramp" and others) are deliberately not flagged.
- **Review** rules (school-quality and neighborhood-character wording, language requirements)
  reflect common brokerage practice, not specific HUD examples, and are labeled that way.
- It covers federal protected classes only. State and local laws can add protected classes.
- **Source of income** ("No Section 8", "vouchers not accepted") is flagged for review. It is not
  a federal protected class, but many states and cities prohibit it. HUD keeps a map of these laws:
  <https://www.hud.gov/helping-americans/housing-choice-vouchers-income-protect>
- Regulation: 24 CFR 100.75, <https://www.ecfr.gov/current/title-24/subtitle-B/chapter-I/subchapter-A/part-100/subpart-B/section-100.75>

## Usability and accessibility

- Pages and the 2.9 MB dictionary load only when needed, so the home page, calculator, Fair Housing check, income limits and finder stay fast on phones.
- Automated WCAG 2.2 AA checks (axe-core) run against every main page in English and Spanish; manual testing with screen readers is still recommended.
- Spanish covers the interface, help text, calculator results, Fair Housing explanations and the published finder page. The Fair Housing check reads ads written in English or Spanish (Spanish patterns are conservative: explicit preferences and exclusions only). Spanish text should be reviewed by a native speaker.
- "Fix in place" only applies changes automatically when they can't change meaning (capital letters, number formats, column names). Spelling guesses need a click each.
- Feedback: nothing is sent from the site. People can copy their note to send privately by email, or post a public GitHub issue.
- A 5-person test plan is in [docs/usability-test-kit.md](docs/usability-test-kit.md).

## Audio guide (optional)

Each page can have a short spoken guide in Doug Devitre's cloned voice (made with ElevenLabs, labelled as AI), with live captions, plus quiet sound effects and music. It is off by default and never plays until a visitor taps Listen. Audio is generated ahead of time by a GitHub Action and served as static files; no visitor data goes to ElevenLabs. See [docs/audio.md](docs/audio.md).

## Roadmap ideas

- Wire the sandbox to a real, licensed feed behind a feature flag (requires an MLS or IDX license)
- Saved mappings per MLS, shareable as JSON
- More languages for the listing form
- Additional Fair Housing rules for state and local protected classes

## Contributing

Issues and pull requests are welcome. Please run `npm run typecheck && npm test` before
opening a PR.

## License

Source code: [MIT](LICENSE). RESO-derived content in `data/schema.json`: see [NOTICE.md](NOTICE.md).
