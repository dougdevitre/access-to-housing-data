# Affordability add-on (v0.1) — spec

An open, optional set of listing fields for income-restricted and subsidized housing.
The RESO Data Dictionary 2.1 has no fields for income limits, program type, voucher
acceptance or affordability end dates. This add-on fills that gap without changing any
official field. **It is this project's proposal, not a RESO standard.**

## Goals

- Let housing authorities, nonprofits and CDCs publish affordable homes in one consistent,
  machine-readable format next to standard listing fields.
- Give renters and counselors the facts that decide eligibility: income limit, rent limit,
  vouchers, waitlist status and how to apply.
- Surface preservation risk: homes whose affordability ends soon.

## Non-goals

- Not a replacement for program compliance systems (rent rolls, income certification).
- Does not store any applicant or tenant personal information.
- Does not publish AMI tables; partners enter the limit that applies to each home.

## Fields

All names start with `AH_` so they can't collide with current or future standard fields.
All apply to the `Property` resource.

| Field | Type | Meaning |
|---|---|---|
| `AH_IncomeRestrictedYN` | Boolean | A household must be under an income limit to rent or buy |
| `AH_AffordabilityProgram` | Multi-select | LIHTC, HOME, CDBG, Public Housing, Project-Based Voucher/Section 8, Section 202, Section 811, USDA Rural, Inclusionary Zoning, Community Land Trust, Deed-Restricted Homeownership, Down Payment Assistance Eligible, Habitat for Humanity, Other Local Program |
| `AH_ProgramNotes` | Text (1024) | Plain-language program or eligibility notes |
| `AH_MaxIncomePercentAMI` | Number (1–200) | Income limit as % of Area Median Income |
| `AH_RestrictedRent` | Number | Program maximum monthly rent |
| `AH_UtilityAllowance` | Number | Program monthly utility allowance |
| `AH_VouchersAcceptedYN` | Boolean | Housing Choice Vouchers and other rental assistance accepted |
| `AH_AffordableUnitsCount` | Number | Income-restricted units in the property |
| `AH_AccessibleUnitsCount` | Number | Accessible units in the property |
| `AH_PopulationServed` | Multi-select (locked) | Only for program-designated housing: General, Older Adults 55+/62+, People with Disabilities, Veterans, People Experiencing Homelessness, Youth Aging Out of Foster Care |
| `AH_WaitlistStatus` | Single-select (locked) | Available Now, Waitlist Open, Waitlist Closed, Lottery |
| `AH_ApplicationURL` | Text | Where to apply |
| `AH_ManagingOrganization` | Text | Who takes applications |
| `AH_AffordabilityStartDate` | Date | When limits began |
| `AH_AffordabilityEndDate` | Date | When limits are scheduled to end |
| `AH_ResaleRestrictedYN` | Boolean | For-sale home with resale price or buyer limits |

Machine-readable definitions: `packages/core/src/affordability.ts`
(`AFFORDABILITY_FIELDS`, `AFFORDABILITY_LOOKUPS`).

## Validation rules

Standard type, length and choice checks apply to every field. Cross-field checks
(`checkAffordability`):

| Rule | Level |
|---|---|
| Income-restricted but no income limit | Should fix |
| Income-restricted but no application link or organization | Should fix |
| Income limit outside 1–200% AMI | Must fix |
| End date before start date | Must fix |
| Affordability already ended | Should fix |
| Affordability ends within 5 years | FYI (preservation risk) |
| Program listed but not marked income-restricted | FYI |
| LIHTC or HOME property marked "vouchers not accepted" | Should fix: federal rules for these programs generally bar refusing voucher holders; confirm with the program administrator |

## Fair Housing

- `AH_PopulationServed` is locked to program designations. Describing who "should" live in
  a home outside a legal designation can raise Fair Housing concerns.
- The Fair Housing checker flags "No Section 8" and similar wording for **review**. Source of
  income is not a federal protected class, but many states and localities prohibit this
  discrimination. See HUD's map: <https://www.hud.gov/helping-americans/housing-choice-vouchers-income-protect>

## Security and privacy

- No personal data fields. Browser tools process files locally; the MCP endpoint is
  read-only and stateless.

## Test plan

- Unit tests: `packages/core/test/affordable.test.ts` (field isolation, validation,
  cross-field rules, CSV coercion, codegen/mock exclusion, cost math, source-of-income rule).
- The downloadable template must validate with zero issues (checked in browser tests).

## Rollout

1. v0.1 (now): fields, checks, form mode, CSV template, calculator, MCP tools.
2. Pilot with one housing authority or CDC; adjust names and choices from real data.
3. v0.2: field translations (Spanish first), AMI helper using HUD income limits, and
   jurisdiction rule packs for source-of-income laws.
4. Share the proposal with the RESO Data Dictionary workgroup for consideration.
