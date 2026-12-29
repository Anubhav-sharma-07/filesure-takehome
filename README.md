# FileSure — Company Filing Story

A single-page React + TypeScript application that turns official-style Indian company filing records (`src/data/filings.json`) into a clear, traceable story a business owner, CA, or lawyer can read in one minute.

> **Sample data disclaimer:** `src/data/filings.json` and every file inside `test-inputs/` are completely made up for demonstration and testing. They do not represent any real company or official MCA filing.

## What it does

Raw company filings often mix money units, repeat records in different date formats, include revised accounts, leave missing years, and contain questionable dates or unit labels. FileSure runs a deterministic, browser-only TypeScript pipeline so every figure on screen stays accurate, explainable, and traceable back to its filing ID.

## Main features

- **One-minute verdict:** Computed from the resolved dataset, reporting overall revenue movement, latest reported profit/loss, loss-making year count, and explicit data-quality qualifications whenever missing years or unresolved unit anomalies affect interpretation.
- **Financial highlights:** Latest reported revenue, latest reported profit/loss, and count of loss-making years with filing ID provenance.
- **Interactive charts (lazy-loaded Recharts):** Separate **Reported revenue (₹ Cr)** and **Reported profit & loss (₹ lakh)** charts with a clear zero baseline, genuine gaps for missing years, amber dashed highlighting for suspected unit issues, hover/touch tooltips, and a collapsible accessible HTML table.
- **Year-by-year timeline (newest first):** Plain-English summary per Indian financial year (April–March), expandable source filing IDs, raw vs normalized provenance, superseded revision chains, and events.
- **Data-quality log:** Explains every duplicate, conflict, revision, missing year, loan chronology mismatch, unknown form, skipped record, and suspected unit inconsistency — and how each was handled.
- **Load your own filings (client-side only):** Upload a `.json` file (max 2 MB) or paste JSON directly. Invalid uploads keep the previous valid story intact. Includes **Reset to sample** and a React `ErrorBoundary` fallback.

## Technology stack

- **UI:** React 19, TypeScript 5.8 (strict), Vite 6, plain CSS with CSS variables, Lucide React
- **Charts:** Recharts 2 (code-split via `React.lazy` + `Suspense`)
- **Validation:** Zod 4 (`4.6.7`)
- **Quality & tests:** Vitest 3, ESLint 9 with `typescript-eslint`, Prettier 3
- **Runtime architecture:** No backend, no database, no external API calls, and no runtime AI calls.

## Data-processing pipeline

```text
Raw JSON (string or object)
  -> validateInput()        src/lib/validate.ts      (Zod schemas, UTF-8 2 MB cap, 5,000-record cap)
  -> normalizeFilings()     src/lib/normalize.ts     (exact whole INR via Math.round, ISO dates, Indian FY)
  -> resolveFilings()       src/lib/resolve.ts       (deduplication, conflicts, revision chains, unknown forms)
  -> analyzeResolution()    src/lib/analyze.ts       (gaps, YoY safety guards, unit anomalies, loan chronology)
  -> buildStory()           src/lib/buildStory.ts    (StoryModel, verdict, plain-English sentences)
  -> React UI               src/pages/CompanyStory.tsx
```

## Key data rules

- **Validation:** Rejects empty input, malformed JSON, wrong root structure, missing/empty `filings`, files `> 2 MB`, and datasets `> 5,000` records. Invalid individual records are skipped with plain-English fix hints so valid records still render.
- **Units & rounding:** Money values (`rupees`, `lakhs`, `crores`) are converted to exact whole INR using `Math.round(value * factor)`. Raw values and units are always preserved in provenance.
- **Dates:** Accepts real calendar dates in `YYYY-MM-DD` and `DD/MM/YYYY`, normalized to ISO `YYYY-MM-DD`.
- **Duplicate & conflict handling:** Records sharing an ID are compared on all normalized fields. Identical copies (`S1081`) are counted once (`info`); conflicting copies are all preserved in `conflictHistory[]` (`warning`, human review required).
- **Revised accounts:** The latest valid filing per FY is active (`S1171`), and every superseded filing (`S1166`) is retained in `supersededFilings[]`. Ambiguous same-date revisions are flagged.
- **Missing years:** Gaps between the earliest and latest Accounts years (`FY 2020-21`) are explicitly marked `missing` with `null` values — never zero — and never imply non-compliance.
- **Unknown forms:** Excluded from financial calculations, retained in the timeline as `"Unrecognised filing"`, and listed in data quality.
- **Suspected unit inconsistency (`S1239`, FY 2023-24):** Reported figures (`₹8.91 lakh` / `₹0.77 lakh`) are **preserved as the default** (`valueType: "reported"`). The possible `crores` interpretation (`₹8.91 Cr` / `₹77 lakh`) is stored separately as an **unverified hypothesis** (`confidence: "medium"`, `requiresHumanReview: true`). Two-pass detection prevents cascading false positives onto clean endpoint years (FY 2024-25).
- **Safe YoY comparisons:** Never calculates a `%` change when the prior value is `<= 0` or when either year has an unresolved suspected unit issue (preventing a misleading `+12,522%` figure on FY 2024-25).
- **Loan chronology (`S1102` / `S1190`):** Flags repayments dated before registration (204-day gap) without changing dates and explicitly notes no loan ID links the two records.
- **No fixed late-filing penalty claim:** Without each company's AGM date and statutory extension context, the engine does not label filings as late based solely on a fixed date like 30 October.

## Project structure

```text
src/
  data/filings.json           # Sample fictional dataset (unchanged)
  lib/
    types.ts                  # Strict StoryModel and pipeline types
    validate.ts               # Zod validation & strict calendar dates
    normalize.ts              # Whole-INR conversion & Indian FY mapping
    resolve.ts                # Duplicates, conflicts, revisions, unknown forms
    analyze.ts                # Missing gaps, YoY guards, unit anomalies, loans
    buildStory.ts             # StoryModel, verdict & sentence builder
    chartData.ts              # Pure chart series transformation
    inputHandler.ts           # File/paste validation wrapper
  components/
    Header.tsx                # Branding, company name, source badge
    Verdict.tsx               # Computed one-minute verdict
    FinancialHighlights.tsx   # 3 KPI cards
    CompanyOverview.tsx       # Incorporation, range, filings, shareholders
    ChartSection.tsx          # Lazy-loaded Recharts revenue & profit charts + table
    Timeline.tsx              # Newest-first timeline with provenance disclosures
    DataQuality.tsx           # Issues log with severity and explanations
    FileUpload.tsx            # .json upload, paste box, reset to sample
    ErrorBoundary.tsx         # Unexpected render error fallback
  pages/CompanyStory.tsx
  styles/
    global.css
    components.css
  tests/                      # 7 Vitest suites (44 tests)
test-inputs/                  # 7 synthetic edge-case JSON fixtures
DATA_AUDIT.md                 # Detailed audit of filings.json
DATA_RULES.md                 # Processing rules reference
PROJECT_RULES.md              # Project constraints
```

## Run locally

```bash
npm install
npm run dev       # Start Vite dev server
npm run typecheck # TypeScript strict check (tsc --noEmit)
npm test          # Run all Vitest tests
npm run lint      # Run ESLint across src/
npm run build     # Typecheck + production build into dist/
npm run preview   # Preview the production build locally
```

## Deploying to Vercel

This project is a static Vite SPA requiring **no backend** and **no environment variables**.

1. Push this repository to GitHub (public or private).
2. Import the repository in [Vercel](https://vercel.com/new).
3. Vercel automatically detects **Vite**:
   - Build command: `npm run build`
   - Output directory: `dist`
4. Click **Deploy**.

## Known limitations

- **No loan/charge ID:** Loan chronology matching relies on `(lender, amount_inr)` and cannot rule out an unmatched earlier loan.
- **No audited balance sheet verification:** Suspected unit inconsistencies (e.g., `S1239`) require human verification.
- **Dev-only test dependency audit:** Production dependencies have **0 vulnerabilities** (`npm audit --omit=dev`). Development-only `vitest@3.2.7` (with transitive `tinypool` and `@vitest/mocker`) has 3 advisories whose fix requires a major Vitest upgrade (`vitest@5.1.2`); deferred intentionally to avoid unnecessary churn.
- **Build notices:** Two non-fatal Rollup `@__PURE__` comment placement notices occur inside `node_modules/zod/v4/core/*`.
- **Automated browser screenshots:** Not executed because Chrome remote debugging was unavailable; manual QA was completed by the developer.
