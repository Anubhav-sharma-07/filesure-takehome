# Data Processing Rules (`src/lib/*.ts`)

Pipeline:
`Raw JSON -> validateInput() -> normalizeFilings() -> resolveFilings() -> analyzeResolution() -> buildStory()`

## 1. Validation (`src/lib/validate.ts`)
- Built with `zod`. Accepts a JSON string or parsed object.
- Rejects empty strings, malformed JSON, non-object roots, missing/non-array `filings`, and empty `filings`.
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
- **YoY changes:** Computed only between immediately consecutive years that both have data. No `%` is emitted when prior revenue is `<= 0` or prior profit is `<= 0`; plain-English labels are used instead.
- **Conservative unit inconsistency detection:**
  - Never silently alters reported figures.
  - Checks both directions (`> 20x` off both nearest positive neighbours).
  - Infers an alternative unit **only** when both neighbours exist and a **unique** alternative unit brings revenue within `3x` of both.
  - Records `originalValue`, `originalUnit`, `inferredValue`, `suggestedUnit`, `evidence`, `confidence`, and `requiresHumanReview: true`.
- **Loan chronology:** Flags repayments dated earlier than the earliest registration for the same `(lender, amount_inr)` without modifying dates.
- **Provenance:** Every reported or inferred financial value carries `{ filingId, originalField, rawValue, originalUnit, normalizedValue, transformationRule, valueType }`.
