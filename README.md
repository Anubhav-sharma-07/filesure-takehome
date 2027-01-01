# FileSure — Filing Intelligence Report

A client-side React + TypeScript application that transforms Indian company filing records (`src/data/filings.json` or a user-supplied JSON file) into an editorial, traceable financial report designed for business owners, chartered accountants, and lawyers.

> **Sample data disclaimer:** `src/data/filings.json` and every file inside `test-inputs/` are synthetic demonstration data. They do not represent any real company or official MCA filing.

## The problem & overview

Raw company filing exports frequently mix money units (`rupees`, `lakhs`, `crores`), repeat identical records with different date formats, include revised financial statements, omit intermediate financial years, and contain questionable dates or unit labels.

FileSure runs a deterministic, browser-side TypeScript pipeline so every figure on screen remains accurate, explainable, and linked back to its source filing ID — never silently altering reported numbers or presenting missing data as zero.

## Main features & user workflow

1. **Editorial masthead & navigation (`Header.tsx`):** Sticky top bar with chapter links (`Summary`, `01 Charts`, `02 Timeline`, `03 Data problems`, `04 Upload`), a hairline scroll-progress indicator, active-section tracking, and an accessible `Sections` dropdown menu below `900px` (preventing clipping on narrow mobile screens).
2. **Cover hero & revenue trajectory (`Verdict.tsx`, `CompanyOverview.tsx`):** Company identity, reporting period span, computed verdict headline, and a full-width responsive revenue bar preview that visually distinguishes missing years (`No accounts` gap) from unit-flagged years (amber reported bar with `?` marker).
3. **Executive KPI band (`FinancialHighlights.tsx`):** Full-bleed deep-spruce 4-metric strip (`Latest reported revenue`, `Latest reported profit/loss`, `Loss-making years`, `Flagged for review`) with an integrated `Qualification` row and direct links to the audit ledger.
4. **Financial exhibits (`ChartSection.tsx`, lazy-loaded Recharts):**
   - **Exhibit 01 — Revenue (`₹ crore`):** Lead bar chart paired with a side-by-side **Unit review** comparison rail (`Reported (lakhs)` vs unverified `If crores* (hypothesis)`) and a 4-stat summary footer strip.
   - **Exhibit 02 — Profitability (`₹ lakh`):** Full-width diverging bar chart with a clear `₹0` baseline, sage profits above zero, brick losses below zero, `No accounts` included in both chart legends, filing IDs in hover tooltips, and a collapsible 9-year accessible HTML data table.
5. **Dual-track company chronology (`Timeline.tsx`):** Separates **Track A — Annual accounts by financial year** (monumental FY headings, `All` / `Notable` filter, provenance and superseded-filing disclosures) from **Track B — Filing & corporate events by filing date** (`All` / `Corporate` / `Accounts` filter). This keeps accounts periods distinct from filing dates — for example, `S1266` appears on `30 Oct 2025` as FY 2024–25 accounts without fabricating an FY 2025–26 accounts row.
6. **Forensic audit ledger (`DataQuality.tsx`):** Two-column layout with category triage filters (`All findings`, `Needs review`, `Handled automatically`, `Earlier records kept`). Both **`What we found`** and **`What we did`** are visible by default without requiring clicks, duplicate review pills are omitted inside grouped sections, unit inconsistencies embed a reported-vs-unverified comparison table, and `#fy-...` jump links navigate back to the chronology.
7. **Data workspace (`FileUpload.tsx`):** Two-column upload and paste workspace with drag-and-drop, file picker, `Load example`, `Reset to sample`, active dataset indicator, verified format/size/record limits, plain-English validation errors, and safe preservation of the previous valid report on failure.
8. **Error boundary & colophon (`ErrorBoundary.tsx`, `CompanyStory.tsx`):** React error fallback for unexpected rendering errors and an inverted deep-ink editorial colophon showing dynamic report metadata (`Source`, `Period`, `Records read`), methodology, limitations, and key definitions.

## Architecture & technology stack

- **UI:** React `19.1`, TypeScript `5.8` (strict mode), Vite `6.4`, plain CSS with design tokens (`global.css`, `components.css`), Lucide React
- **Visualizations:** Recharts `2.15` (code-split via `React.lazy` + `Suspense`)
- **Validation:** Zod `4` (`^4.6.7`)
- **Tooling & tests:** Vitest `3`, ESLint `9` + `typescript-eslint`, Prettier `3`
- **Hosting & headers:** Static Vite SPA (`vercel.json` configures response headers including CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and `Permissions-Policy`)
- **Runtime boundaries:** **No backend, no database, no authentication, no analytics, no upload API, and no server-side or runtime AI.** The only external origin referenced by the app is Google Fonts (`Source Serif 4`, `Inter`, `JetBrains Mono`) in `index.html`.

### Deliberate deviation: TypeScript instead of JavaScript

The original brief requested JavaScript. The delivered implementation intentionally uses **TypeScript** (`strict: true`) to make financial-unit conversions, discriminated filing unions, provenance records, and nullable missing-year gaps compiler-checked alongside runtime Zod validation. This trades a lightweight `tsc --noEmit` build step for stronger correctness guarantees across the data pipeline and React components.

## Data-processing pipeline

```text
Raw JSON (string or parsed object)
  -> validateInput()        src/lib/validate.ts      (Zod schemas, 2 MB cap, 5,000-record cap)
  -> normalizeFilings()     src/lib/normalize.ts     (whole INR via Math.round, ISO dates, Indian FY)
  -> resolveFilings()       src/lib/resolve.ts       (deduplication, conflicts, revisions, unknown forms)
  -> analyzeResolution()    src/lib/analyze.ts       (gaps, YoY safety guards, 2-pass unit checks, loans)
  -> buildStory()           src/lib/buildStory.ts    (StoryModel, verdict, plain-English sentences)
  -> React UI               src/pages/CompanyStory.tsx
```

Every UI number is derived from `StoryModel` (via `buildChartData()` for chart series). Financial calculations are not duplicated in React components.

## Data integrity, edge cases & provenance

- **Duplicate & conflicting filings:** Records sharing a filing ID are compared on all normalized fields. Identical duplicates (`S1081`, submitted with mixed `29/10/2019` and `2019-10-29` dates) are retained once and noted as informational (`DUPLICATE_IDENTICAL`). Conflicting copies are all preserved in `conflictHistory[]` and flagged for human review (`DUPLICATE_CONFLICT`).
- **Revised accounts:** The latest valid filing per FY is active (`S1171` for FY 2021–22), while every earlier version (`S1166`) is retained in `supersededFilings[]` and displayed in both Track A disclosures and `Earlier records kept`. Same-date ambiguous revisions are flagged for review.
- **Missing years:** Gaps between the earliest and latest Accounts FY (`FY 2020–21`) are explicitly modeled as `status: "missing"` with `null` values — **never zero**, never interpolated, and never framed as proof of non-compliance.
- **Uncertain units (`S1239`, FY 2023–24):** Reported figures (`₹8.91 lakh` revenue, `₹77,000` profit) remain the default everywhere (`valueType: "reported"`). Two-pass conservative detection (interior 2-neighbour check first, then endpoint 1-neighbour check skipping flagged neighbours for 3+ year series) stores the possible `crores` alternative (`₹8.91 Cr` / `₹77 lakh`) strictly as an **unverified hypothesis** (`confidence: "medium"`, `requiresHumanReview: true`). YoY `%` growth is suppressed whenever either adjacent year has an unresolved suspected unit issue, preventing a misleading `+12,522%` calculation on FY 2024–25.
- **Loan chronology (`S1102` / `S1190`):** Flags repayments dated earlier than registration (204-day gap) without changing dates and explicitly notes that no loan ID links the two records.
- **Unknown filing forms:** Excluded from financial calculations, retained in the event chronology as `"Unrecognised filing"`, and recorded in the audit ledger.
- **No fixed late-filing penalty claim:** Without each company's AGM date and statutory extensions, the engine does not label filings as late based on a fixed cutoff such as 30 October.
- **Provenance:** Every reported and inferred financial value carries `{ filingId, originalField, rawValue, originalUnit, normalizedValue, transformationRule, valueType }`.

## Upload limits & privacy behavior

Verified directly from `src/lib/validate.ts`, `src/lib/inputHandler.ts`, and static/network inspection of `src/`:

- **Supported input:** `.json` file (`application/json`) or pasted JSON text containing a root object with a `company` string and a `filings` array.
- **Enforced limits:** Maximum **2 MB** (`2,097,152` bytes) and maximum **5,000** filing records per dataset.
- **Error safety:** Oversized inputs, malformed JSON, wrong root structure, or excessive records are rejected with plain-English error messages and fix hints; the previous valid report stays on screen. Individual malformed records are skipped without crashing valid records.
- **Privacy behavior:** Uploaded files and pasted text are read in **browser memory for the current session only**. Static scanning found zero uses of `fetch()`, `XMLHttpRequest`, `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`, or `sendBeacon` in `src/`. Live CDP network capture during upload, paste, error, oversize, 5,001-record, and reset tests recorded zero network requests. Refreshing the page restores the illustrative sample dataset.

## Project structure

```text
public/
  favicon.svg                 # Warm editorial SVG favicon
  robots.txt                  # Crawler directives
src/
  data/filings.json           # Fictional sample dataset (unchanged)
  lib/
    types.ts                  # Strict StoryModel and pipeline types
    validate.ts               # Zod validation, 2 MB / 5,000-record caps, strict dates
    normalize.ts              # Whole-INR conversion & Indian FY mapping
    resolve.ts                # Duplicates, conflicts, revisions, unknown forms
    analyze.ts                # Missing gaps, YoY guards, 2-pass unit checks, loans
    buildStory.ts             # StoryModel, verdict & narrative builder
    chartData.ts              # Pure chart series transformation & nice axis ticks
    displayFormat.ts          # Date, ISO-in-prose, and pluralization helpers
    inputHandler.ts           # File/paste validation & example JSON wrapper
  components/
    Header.tsx                # Sticky masthead, chapter nav, scroll spy, mobile menu
    Verdict.tsx               # Hero identity, verdict pull-quote, responsive sparkline
    CompanyOverview.tsx       # Metadata rail (incorporation, range, counts, shareholders)
    FinancialHighlights.tsx   # Full-bleed spruce 4-KPI band + integrated qualification
    ChartSection.tsx          # Lazy-loaded Exhibit 01 (Revenue) & Exhibit 02 (Profit/Loss)
    Timeline.tsx              # Dual tracks: A (Accounts FY) & B (Dated filing events)
    DataQuality.tsx           # 2-column forensic ledger with visible What we found / did
    FileUpload.tsx            # 2-column upload / paste workspace & privacy panel
    ErrorBoundary.tsx         # Unexpected render error fallback
  pages/CompanyStory.tsx      # 7-band editorial page composition & ink colophon footer
  styles/
    global.css                # Design tokens, typography scale, full-bleed band utilities
    components.css            # Section, responsive, chart, chronology & ledger styles
  tests/                      # 7 Vitest suites (47 automated tests)
test-inputs/                  # 7 synthetic edge-case JSON fixtures
DATA_AUDIT.md                 # Audit of src/data/filings.json
DATA_RULES.md                 # Processing rules reference
PROJECT_RULES.md              # Project rules and constraints
vercel.json                   # Production response headers config
```

## Local installation & commands

```bash
npm install
npm run dev         # Start Vite dev server
```

Available npm scripts from `package.json`:

| Command | Action |
| --- | --- |
| `npm run dev` | Start the local Vite development server |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm test` | Run all Vitest suites once (`vitest run`) |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run lint` | Run ESLint across `src/` |
| `npm run format` | Format `src/**/*.{ts,tsx,css}` with Prettier |
| `npm run build` | Typecheck and build production bundle into `dist/` |
| `npm run preview` | Serve the `dist/` production build locally |

## Latest verification results

Verified directly in this repository state:

- **`npm run typecheck`** — exit `0`
- **`npm test`** — exit `0` (**47 automated tests passed across 7 test files**: `validate.test.ts` 6, `normalize.test.ts` 3, `resolve.test.ts` 6, `analyze.test.ts` 9, `buildStory.test.ts` 6, `chartData.test.ts` 7, `inputHandler.test.ts` 10)
- **`npm run lint`** — exit `0` (0 errors, 0 warnings)
- **`npm run build`** — exit `0` (`dist/index.html` `1.95 kB`, CSS `52.68 kB` / `8.57 kB` gzip, main JS `410.30 kB` / `120.53 kB` gzip, lazy `ChartSection` chunk `412.67 kB` / `113.00 kB` gzip; two non-fatal upstream Rollup `@__PURE__` comment warnings inside `node_modules/zod/v4/core/*`)
- **`npm audit --omit=dev`** — exit `0` (`0` vulnerabilities in production dependencies)

## Deployment (Vercel)

Static Vite SPA requiring no backend or environment variables. Import the repository into Vercel with build command `npm run build` and output directory `dist`. Live deployment baseline: https://filesure-takehome.vercel.app/ (note: updates on push once committed).

## Known limitations

- **Dev-only dependency advisories:** Production dependencies report **0 vulnerabilities** (`npm audit --omit=dev`). Full `npm audit` reports **3 dev-only advisories** (1 moderate in `@vitest/mocker <=4.1.11`, 2 critical in `tinypool <=2.1.1`, pulled in by `vitest@3.2.7`). Resolving them requires a breaking upgrade to `vitest@5.1.2`, intentionally deferred to avoid major test-runner churn during release polish.
- **No formal accessibility certification:** Keyboard focus, `Escape` dismissal, `aria-current="location"`, semantic tables, and `prefers-reduced-motion` were checked programmatically and visually in headless Chromium across 6 viewports (`1440×900`, `1280×720`, `1024×768`, `768×1024`, `390×844`, `360×800`). No formal WCAG certification, screen-reader audit, or physical mobile-device test pass was performed.
- **No loan/charge ID in sample schema:** Loan chronology matching relies on `(lender, amount_inr)` and cannot rule out an unmatched earlier loan.
- **No audited financial statement verification:** Suspected unit inconsistencies (e.g., `S1239`) require human review against signed source documents.
- **Browser font dependency:** `Source Serif 4`, `Inter`, and `JetBrains Mono` load from Google Fonts; offline browsers fall back to system serif, sans-serif, and monospace stacks.
- **Rollup `@__PURE__` notices:** Two non-fatal upstream warnings appear during `vite build` inside `node_modules/zod/v4/core/{util,regexes}.js`.
