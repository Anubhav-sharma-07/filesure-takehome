import type {
  DuplicateConflictAudit,
  NormalizedAccounts,
  NormalizedAnnualReturn,
  NormalizedFiling,
  ResolutionResult,
  ResolvedAccountsYear,
  StoryIssue,
  ValidationError,
} from './types.ts';

function canonicalSignature(f: NormalizedFiling): string {
  const base: Record<string, unknown> = {
    id: f.id,
    form: f.form,
    filed: f.filed,
    isUnknownForm: f.isUnknownForm,
    financialYear: f.financialYear,
    note: f.note,
  };

  if (f.isUnknownForm) {
    const rawRest: Record<string, unknown> = {};
    for (const key of Object.keys(f.raw).sort()) {
      if (key === 'filed') continue;
      rawRest[key] = f.raw[key];
    }
    base.rawRest = rawRest;
    return JSON.stringify(base);
  }

  switch (f.form) {
    case 'Incorporation':
      base.directors = f.directors;
      base.capitalInr = f.capitalInr;
      break;
    case 'Accounts':
      base.unit = f.unit;
      base.revenueInr = f.revenueInr;
      base.profitInr = f.profitInr;
      break;
    case 'Annual return':
      base.shareholders = f.shareholders;
      break;
    case 'Share allotment':
      base.shares = f.shares;
      base.raisedInr = f.raisedInr;
      break;
    case 'Loan registered':
    case 'Loan repaid':
      base.lender = f.lender.toLowerCase();
      base.amountInr = f.amountInr;
      break;
    case 'Director joined':
    case 'Director left':
      base.name = f.name;
      break;
  }

  return JSON.stringify(base);
}

/**
 * Resolve duplicate IDs, conflicting records, unknown forms, revised Accounts,
 * and late-filing informational notes on original Accounts filings.
 */
export function resolveFilings(
  normalized: readonly NormalizedFiling[],
  validationErrors: readonly ValidationError[] = [],
): ResolutionResult {
  const issues: StoryIssue[] = [];
  const conflictHistory: DuplicateConflictAudit[] = [];
  let seq = 1;
  const nextId = (prefix: string): string => `${prefix}-${seq++}`;

  // Surface validation errors as structured issues.
  for (const err of validationErrors) {
    issues.push({
      id: nextId('val'),
      code: 'VALIDATION_ERROR',
      severity: 'error',
      title: 'Record skipped due to invalid or missing fields',
      whatWeFound: err.message,
      whatWeDid: `Skipped record #${err.recordIndex + 1} so valid records can still be processed. Hint: ${err.hint}`,
      filingIds: err.filingId ? [err.filingId] : [],
      requiresHumanReview: true,
    });
  }

  // 1. Group repeated IDs and compare all normalized fields.
  const byId = new Map<string, NormalizedFiling[]>();
  for (const f of normalized) {
    const existing = byId.get(f.id);
    if (existing) existing.push(f);
    else byId.set(f.id, [f]);
  }

  const resolvedFilings: NormalizedFiling[] = [];
  for (const [id, group] of byId.entries()) {
    if (group.length === 1) {
      resolvedFilings.push(group[0]);
      continue;
    }

    const signatures = group.map(canonicalSignature);
    const allIdentical = signatures.every((sig) => sig === signatures[0]);

    if (allIdentical) {
      const preferred = group.find((g) => g.dateFormat === 'YYYY-MM-DD') ?? group[0];
      resolvedFilings.push(preferred);

      const distinctRawDates = [...new Set(group.map((g) => g.filedRaw))];
      const formatDetails =
        distinctRawDates.length > 1
          ? ` Different date formats (${distinctRawDates.join(' and ')}) normalized to ${preferred.filed}.`
          : '';

      issues.push({
        id: nextId('dup'),
        code: 'DUPLICATE_IDENTICAL',
        severity: 'info',
        title: `Duplicate filing counted once (${id})`,
        whatWeFound: `Filing ${id} appeared ${group.length} times with identical normalized fields.${formatDetails}`,
        whatWeDid: `Retained one copy (${preferred.filed}) and ignored ${group.length - 1} duplicate record(s).`,
        filingIds: [id],
        requiresHumanReview: false,
      });
    } else {
      const sorted = [...group].sort(
        (a, b) => a.filed.localeCompare(b.filed) || a.recordIndex - b.recordIndex,
      );
      const selected = sorted[sorted.length - 1];
      resolvedFilings.push(selected);

      const reason = `Same filing ID ${id} appeared with differing normalized content; all ${group.length} records were preserved in conflictHistory.`;
      conflictHistory.push({
        filingId: id,
        records: [...group],
        selectedFiling: selected,
        reason,
      });

      issues.push({
        id: nextId('conflict'),
        code: 'DUPLICATE_CONFLICT',
        severity: 'warning',
        title: `Conflicting records share filing ID (${id})`,
        whatWeFound: `Filing ${id} appeared ${group.length} times with different normalized fields.`,
        whatWeDid: `Preserved all ${group.length} records in the audit history and temporarily selected the latest-dated copy (${selected.filed}). Verify which filing is official.`,
        filingIds: [id],
        requiresHumanReview: true,
      });
    }
  }

  // 2. Flag unknown forms (retained for timeline, excluded from calculations).
  const accountsByYearRaw = new Map<string, NormalizedAccounts[]>();
  const annualReturnsByYearRaw = new Map<string, NormalizedAnnualReturn[]>();

  for (const f of resolvedFilings) {
    if (f.isUnknownForm) {
      issues.push({
        id: nextId('unknown'),
        code: 'UNKNOWN_FORM',
        severity: 'info',
        title: `Unrecognised filing form: "${f.form}"`,
        whatWeFound: `Filing ${f.id} dated ${f.filed} uses unrecognised form type "${f.form}".`,
        whatWeDid: 'Excluded it from financial calculations and kept it visible in the timeline as "Unrecognised filing".',
        filingIds: [f.id],
        requiresHumanReview: true,
      });
      continue;
    }

    if (f.form === 'Accounts') {
      const list = accountsByYearRaw.get(f.financialYear) ?? [];
      list.push(f);
      accountsByYearRaw.set(f.financialYear, list);
    } else if (f.form === 'Annual return') {
      const list = annualReturnsByYearRaw.get(f.financialYear) ?? [];
      list.push(f);
      annualReturnsByYearRaw.set(f.financialYear, list);
    }
  }

  // 3. Revision resolution for Accounts + original-only late filing check.
  const accountsByYear = new Map<string, ResolvedAccountsYear>();
  for (const [fy, group] of accountsByYearRaw.entries()) {
    const sorted = [...group].sort((a, b) => {
      const dateCmp = a.filed.localeCompare(b.filed);
      if (dateCmp !== 0) return dateCmp;
      if (a.isMarkedRevised !== b.isMarkedRevised) return a.isMarkedRevised ? 1 : -1;
      return a.recordIndex - b.recordIndex;
    });

    const original = sorted[0];
    const active = sorted[sorted.length - 1];
    const superseded = sorted.slice(0, -1).map((s) => ({
      filingId: s.id,
      filed: s.filed,
      unit: s.unit,
      rawRevenue: s.rawRevenue,
      rawProfit: s.rawProfit,
      revenueInr: s.revenueInr,
      profitInr: s.profitInr,
      note: s.note,
    }));

    // Detect ambiguous same-date revisions (top two share the same filed date and neither
    // uniquely carries a "revised" marker).
    let hasAmbiguousRevision = false;
    if (sorted.length >= 2) {
      const top = sorted[sorted.length - 1];
      const prevTop = sorted[sorted.length - 2];
      if (top.filed === prevTop.filed && top.isMarkedRevised === prevTop.isMarkedRevised) {
        hasAmbiguousRevision = true;
        issues.push({
          id: nextId('ambig-rev'),
          code: 'AMBIGUOUS_REVISION',
          severity: 'warning',
          title: `Ambiguous same-date accounts filings for FY ${fy}`,
          whatWeFound: `Filings ${prevTop.id} and ${top.id} for FY ${fy} share the exact same filing date (${top.filed}) with no clear revision marker.`,
          whatWeDid: `Selected ${top.id} based on input order and retained ${prevTop.id} in superseded history. Confirm which filing is official.`,
          filingIds: [prevTop.id, top.id],
          requiresHumanReview: true,
        });
      }
    }

    if (superseded.length > 0 && !hasAmbiguousRevision) {
      const prev = superseded[superseded.length - 1];
      issues.push({
        id: nextId('rev'),
        code: 'REVISED_ACCOUNTS',
        severity: 'info',
        title: `Revised accounts used for FY ${fy}`,
        whatWeFound: `FY ${fy} has ${sorted.length} Accounts filings. Earlier ${prev.filingId} (${prev.filed}) reported revenue ${prev.rawRevenue} ${prev.unit}, profit ${prev.rawProfit} ${prev.unit}. Later ${active.id} (${active.filed}) reported revenue ${active.rawRevenue} ${active.unit}, profit ${active.rawProfit} ${active.unit}.`,
        whatWeDid: `Used the latest filing (${active.id}) for the primary story and kept all ${superseded.length} earlier filing(s) preserved.`,
        filingIds: sorted.map((s) => s.id),
        requiresHumanReview: false,
      });
    }

    // Late-filing rule intentionally omitted: without each company's AGM date and
    // applicable statutory extensions, a fixed cutoff date (such as 30 October)
    // cannot reliably indicate whether a filing was late.

    accountsByYear.set(fy, {
      financialYear: fy,
      active,
      original,
      superseded,
      hasAmbiguousRevision,
    });
  }

  // 4. Latest Annual return per FY.
  const shareholdersByYear = new Map<string, NormalizedAnnualReturn>();
  for (const [fy, group] of annualReturnsByYearRaw.entries()) {
    const sorted = [...group].sort((a, b) => a.filed.localeCompare(b.filed) || a.recordIndex - b.recordIndex);
    shareholdersByYear.set(fy, sorted[sorted.length - 1]);
  }

  return {
    filings: [...resolvedFilings].sort(
      (a, b) => a.filed.localeCompare(b.filed) || a.recordIndex - b.recordIndex,
    ),
    accountsByYear,
    shareholdersByYear,
    conflictHistory,
    issues,
  };
}
