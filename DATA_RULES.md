# Data Processing Rules (`src/lib/*.ts`)

Pipeline:
`Raw JSON -> validateInput() -> normalizeFilings() -> resolveFilings() -> analyzeResolution() -> buildStory()`

## 1. Validation (`src/lib/validate.ts`)
- Built with `zod`. Accepts a JSON string or parsed object.
- Rejects empty strings, malformed JSON, non-object roots, missing/non-array `filings`, empty `filings`, input larger than `MAX_INPUT_BYTES` (**2 MB**), and datasets exceeding `MAX_FILINGS_COUNT` (**5,000** records).
- Validates each record independently so bad records never crash valid ones.
- Returns structured `ValidationError` entries with `recordIndex`, `filingId`, `field`, `message`, and `hint`.
- Strict date parsing accepts only real calendar dates in `YYYY-MM-DD` or `DD/MM/YYYY`.
- Unknown filing forms with valid `id`, `form`, and `filed` are preserved with `isUnknownForm: true`.
- Source objects are shallow-cloned and frozen so input is never mutated.

## 2. Normalization (`src/lib/normalize.ts`)
- Converts money to whole INR with `Math.round(value * factor)` (`rupees: 1`, `lakhs: 100000`, `crores: 10000000`).
- Preserves raw values, raw units, and raw date strings alongside canonical values.
- Maps filing dates to Indian financial years (April–March).
- Canonicalizes whitespace in strings.

## 3. Duplicate & revision resolution (`src/lib/resolve.ts`)
- **Identical duplicates:** Same `id` and all normalized semantic fields match → keep one copy and emit `DUPLICATE_IDENTICAL` (`info`).
- **Conflicting duplicates:** Same `id` with differing normalized fields → preserve **all** copies in `conflictHistory` and emit `DUPLICATE_CONFLICT` (`warning`, `requiresHumanReview: true`).
- **Revisions:** Latest valid filing per FY is active; **all** earlier filings are retained in `supersededFilings[]`.
- **Ambiguous revisions:** If top two filings for an FY share the same `filed` date with the same revision-marker status, emit `AMBIGUOUS_REVISION` (`warning`, `requiresHumanReview: true`).
- **Unknown forms:** Excluded from calculations, retained for timeline display as `"Unrecognised filing"`, and emitted as `UNKNOWN_FORM`.
- **Late filing timing (not flagged automatically):** Because statutory filing deadlines depend on each company's AGM date and applicable government extensions (neither of which is present in this dataset), the TypeScript engine does **not** flag or label filings as late based on a fixed cutoff date such as 30 October. Filing dates are still displayed factually in the timeline.

## 4. Analysis & provenance (`src/lib/analyze.ts`)
- **Missing years:** Every gap between the earliest and latest Accounts FY is marked `status: "missing"` with `null` values (never zero).
- **YoY changes:** Computed only between immediately consecutive years that both have data. No `%` is emitted when prior revenue is `<= 0`, when prior profit is `<= 0`, or when either year has `status === "suspected-unit-error"`; plain-English explanations are used instead.
- **Conservative unit inconsistency detection (two-pass):**
  - Never silently alters reported figures.
  - **Pass 1 (interior years):** Checks both directions (`> 20x` off both nearest positive neighbours). Infers an alternative unit **only** when a **unique** alternative unit brings revenue within `3x` of both neighbours, recording `originalRevenueInr`, `originalProfitInr`, `inferredRevenueInr`, `inferredProfitInr`, `suggestedUnit`, `evidence`, `confidence: "medium"`, and `requiresHumanReview: true`. If zero or multiple candidate units fit, marks `suggestedUnit: null` with `confidence: "low"`.
  - **Pass 2 (endpoint years):** Checks single-neighbour endpoints (`> 20x`), skipping any single neighbour already flagged in Pass 1 for datasets with 3+ years so a suspected interior error does not cascade a false positive onto a clean endpoint year (e.g., `FY 2024-25`). Flags with `suggestedUnit: null` and `confidence: "low"`.
- **Loan chronology:** Flags repayments dated earlier than the earliest registration for the same `(lender, amount_inr)` without modifying dates.
- **Provenance:** Every reported or inferred financial value carries `{ filingId, originalField, rawValue, originalUnit, normalizedValue, transformationRule, valueType }`.
