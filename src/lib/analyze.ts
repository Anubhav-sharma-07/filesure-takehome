import type {
  AnalysisResult,
  AnalyzedYear,
  MoneyUnit,
  NormalizedLoanEvent,
  ResolutionResult,
  StoryIssue,
  UnitAnomaly,
  YoYChange,
} from './types.ts';
import { convertToWholeInr, daysBetweenIso, listFinancialYearRange } from './normalize.ts';
import { parseFinancialYear, UNIT_FACTORS } from './validate.ts';

const UNIT_ERROR_THRESHOLD = 20;
const UNIT_FIT_THRESHOLD = 3;

export function formatRatio(r: number): string {
  if (!Number.isFinite(r) || r < 0) return 'unavailable';
  if (r === 0) return '0%';
  if (r < 0.1) {
    const pct = r * 100;
    if (pct < 0.01) return '<0.01%';
    const formatted = pct < 1 ? Number(pct.toFixed(2)) : Number(pct.toFixed(1));
    return `${formatted}%`;
  }
  return `${Number(r.toFixed(1))}x`;
}

function isWithinFactor(ratio: number, factor: number): boolean {
  return ratio >= 1 / factor && ratio <= factor;
}

function computeYoY(prev: AnalyzedYear | null, curr: AnalyzedYear): YoYChange | null {
  if (!prev || prev.status === 'missing' || curr.status === 'missing') return null;
  if (prev.revenueInr === null || curr.revenueInr === null) return null;
  if (prev.profitInr === null || curr.profitInr === null) return null;

  if (prev.status === 'suspected-unit-error') {
    const reason =
      "Year-on-year comparison unavailable because the previous year's reported figures have an unresolved unit issue.";
    return {
      revenueDeltaInr: null,
      revenuePct: null,
      revenueLabel: reason,
      profitDeltaInr: null,
      profitPct: null,
      profitLabel: reason,
    };
  }

  if (curr.status === 'suspected-unit-error') {
    const reason =
      "Year-on-year comparison unavailable because this year's reported figures have an unresolved unit issue.";
    return {
      revenueDeltaInr: null,
      revenuePct: null,
      revenueLabel: reason,
      profitDeltaInr: null,
      profitPct: null,
      profitLabel: reason,
    };
  }

  const revenueDeltaInr = curr.revenueInr - prev.revenueInr;
  let revenuePct: number | null = null;
  let revenueLabel: string;

  if (prev.revenueInr <= 0) {
    if (curr.revenueInr > 0) revenueLabel = 'moved from non-positive to positive revenue';
    else if (curr.revenueInr === 0) revenueLabel = 'remained at zero revenue';
    else revenueLabel = 'remained negative';
  } else {
    revenuePct = (revenueDeltaInr / prev.revenueInr) * 100;
    const rounded = Math.round(revenuePct);
    if (rounded === 0) revenueLabel = 'flat (0%)';
    else revenueLabel = rounded > 0 ? `up ${rounded}%` : `down ${Math.abs(rounded)}%`;
  }

  const profitDeltaInr = curr.profitInr - prev.profitInr;
  let profitPct: number | null = null;
  let profitLabel: string;

  if (prev.profitInr < 0 && curr.profitInr > 0) {
    profitLabel = 'moved from loss to profit';
  } else if (prev.profitInr > 0 && curr.profitInr < 0) {
    profitLabel = 'moved from profit to loss';
  } else if (prev.profitInr === 0) {
    profitLabel = curr.profitInr > 0 ? 'moved from breakeven to profit' : curr.profitInr < 0 ? 'moved from breakeven to loss' : 'remained at breakeven';
  } else if (prev.profitInr < 0 && curr.profitInr <= 0) {
    if (curr.profitInr > prev.profitInr) profitLabel = 'loss narrowed';
    else if (curr.profitInr < prev.profitInr) profitLabel = 'loss widened';
    else profitLabel = 'loss unchanged';
  } else {
    profitPct = (profitDeltaInr / prev.profitInr) * 100;
    const rounded = Math.round(profitPct);
    if (rounded === 0) profitLabel = 'flat (0%)';
    else profitLabel = rounded > 0 ? `up ${rounded}%` : `down ${Math.abs(rounded)}%`;
  }

  return {
    revenueDeltaInr,
    revenuePct,
    revenueLabel,
    profitDeltaInr,
    profitPct,
    profitLabel,
  };
}

/**
 * Run financial analysis, missing year gap detection, conservative unit inconsistency
 * detection (never silently overwriting reported values), and loan chronology checks.
 */
export function analyzeResolution(resolution: ResolutionResult): AnalysisResult {
  const issues: StoryIssue[] = [...resolution.issues];
  const unitAnomalies: UnitAnomaly[] = [];
  let seq = 1;
  const nextId = (prefix: string): string => `${prefix}-${seq++}`;

  const sortedFys = [...resolution.accountsByYear.keys()].sort(
    (a, b) => parseFinancialYear(a)!.startYear - parseFinancialYear(b)!.startYear,
  );

  const years: AnalyzedYear[] = [];
  const missingYears: string[] = [];
  const lossYears: string[] = [];

  if (sortedFys.length > 0) {
    const fullRange = listFinancialYearRange(sortedFys[0], sortedFys[sortedFys.length - 1]);
    for (const fy of fullRange) {
      const annualReturn = resolution.shareholdersByYear.get(fy) ?? null;
      const accounts = resolution.accountsByYear.get(fy);

      if (!accounts) {
        missingYears.push(fy);
        issues.push({
          id: nextId('missing'),
          code: 'MISSING_YEAR',
          severity: 'warning',
          title: `Missing accounts for FY ${fy}`,
          whatWeFound: `No Accounts filing was found for FY ${fy} between earlier and later filings.`,
          whatWeDid: 'Marked this year as missing (never treated as zero) and excluded it from year-on-year percentages.',
          filingIds: [],
          requiresHumanReview: true,
        });

        years.push({
          financialYear: fy,
          status: 'missing',
          revenueInr: null,
          profitInr: null,
          isLoss: false,
          filed: null,
          filingIds: [],
          shareholders: annualReturn ? annualReturn.shareholders : null,
          shareholdersFilingId: annualReturn ? annualReturn.id : null,
          supersededFilings: [],
          unitAnomaly: null,
          provenance: null,
          yoy: null,
        });
        continue;
      }

      const { active, superseded } = accounts;
      if (active.profitInr < 0) lossYears.push(fy);

      years.push({
        financialYear: fy,
        status: superseded.length > 0 ? 'revised' : 'reported',
        revenueInr: active.revenueInr,
        profitInr: active.profitInr,
        isLoss: active.profitInr < 0,
        filed: active.filed,
        filingIds: [active.id],
        shareholders: annualReturn ? annualReturn.shareholders : null,
        shareholdersFilingId: annualReturn ? annualReturn.id : null,
        supersededFilings: superseded,
        unitAnomaly: null,
        provenance: {
          revenue: {
            filingId: active.id,
            originalField: 'revenue',
            rawValue: active.rawRevenue,
            originalUnit: active.unit,
            normalizedValue: active.revenueInr,
            transformationRule: `multiply_by_${UNIT_FACTORS[active.unit]}_round`,
            valueType: 'reported',
          },
          profit: {
            filingId: active.id,
            originalField: 'profit',
            rawValue: active.rawProfit,
            originalUnit: active.unit,
            normalizedValue: active.profitInr,
            transformationRule: `multiply_by_${UNIT_FACTORS[active.unit]}_round`,
            valueType: 'reported',
          },
        },
        yoy: null,
      });
    }
  }

  // Conservative unit inconsistency detection.
  // Never silently alters reported values; attaches suspected anomaly with inferred values & provenance.
  const candidateUnits = Object.keys(UNIT_FACTORS) as MoneyUnit[];

  const findNeighbours = (index: number): { prev: AnalyzedYear | null; next: AnalyzedYear | null } => {
    let prev: AnalyzedYear | null = null;
    for (let p = index - 1; p >= 0; p -= 1) {
      if (years[p].status !== 'missing' && (years[p].revenueInr ?? 0) > 0) {
        prev = years[p];
        break;
      }
    }
    let next: AnalyzedYear | null = null;
    for (let n = index + 1; n < years.length; n += 1) {
      if (years[n].status !== 'missing' && (years[n].revenueInr ?? 0) > 0) {
        next = years[n];
        break;
      }
    }
    return { prev, next };
  };

  // Pass 1: Interior years (both previous and next positive neighbours exist).
  for (let i = 0; i < years.length; i += 1) {
    const curr = years[i];
    if (curr.status === 'missing' || curr.revenueInr === null || curr.revenueInr <= 0 || !curr.provenance) {
      continue;
    }

    const { prev, next } = findNeighbours(i);
    if (!prev || !next) continue;

    const activeAccounts = resolution.accountsByYear.get(curr.financialYear)!.active;

    const ratioPrev = curr.revenueInr / prev.revenueInr!;
    const ratioNext = curr.revenueInr / next.revenueInr!;
    const bothTooLow = ratioPrev < 1 / UNIT_ERROR_THRESHOLD && ratioNext < 1 / UNIT_ERROR_THRESHOLD;
    const bothTooHigh = ratioPrev > UNIT_ERROR_THRESHOLD && ratioNext > UNIT_ERROR_THRESHOLD;

    if (!bothTooLow && !bothTooHigh) continue;

    // Require a UNIQUE plausible alternative unit.
    const matches = candidateUnits
      .filter((u) => u !== activeAccounts.unit)
      .map((u) => {
        const rev = convertToWholeInr(activeAccounts.rawRevenue, u);
        const prof = convertToWholeInr(activeAccounts.rawProfit, u);
        const rPrev = rev / prev.revenueInr!;
        const rNext = rev / next.revenueInr!;
        return { unit: u, rev, prof, rPrev, rNext };
      })
      .filter(
        (m) =>
          isWithinFactor(m.rPrev, UNIT_FIT_THRESHOLD) &&
          isWithinFactor(m.rNext, UNIT_FIT_THRESHOLD),
      );

    if (matches.length === 1) {
      const m = matches[0];
      const currMargin = (activeAccounts.rawProfit / activeAccounts.rawRevenue) * 100;
      const prevMargin = (prev.profitInr! / prev.revenueInr!) * 100;
      const nextMargin = (next.profitInr! / next.revenueInr!) * 100;

      const evidence = `As reported (${activeAccounts.rawRevenue} ${activeAccounts.unit}), revenue is ${formatRatio(ratioPrev)} of FY ${prev.financialYear} and ${formatRatio(ratioNext)} of FY ${next.financialYear}. Treating the unit as "${m.unit}" brings revenue to ${formatRatio(m.rPrev)} of FY ${prev.financialYear} and ${formatRatio(m.rNext)} of FY ${next.financialYear}. Profit margin is ${currMargin.toFixed(1)}% (neighbours: ${prevMargin.toFixed(1)}% and ${nextMargin.toFixed(1)}%), consistent with both revenue and profit sharing the same unit.`;

      const anomaly: UnitAnomaly = {
        financialYear: curr.financialYear,
        filingId: activeAccounts.id,
        originalUnit: activeAccounts.unit,
        suggestedUnit: m.unit,
        originalRevenueInr: curr.revenueInr,
        originalProfitInr: curr.profitInr!,
        inferredRevenueInr: m.rev,
        inferredProfitInr: m.prof,
        revenueProvenance: {
          filingId: activeAccounts.id,
          originalField: 'revenue',
          rawValue: activeAccounts.rawRevenue,
          originalUnit: activeAccounts.unit,
          normalizedValue: m.rev,
          transformationRule: `suspected_unit_inference_${activeAccounts.unit}_to_${m.unit}`,
          valueType: 'inferred',
        },
        profitProvenance: {
          filingId: activeAccounts.id,
          originalField: 'profit',
          rawValue: activeAccounts.rawProfit,
          originalUnit: activeAccounts.unit,
          normalizedValue: m.prof,
          transformationRule: `suspected_unit_inference_${activeAccounts.unit}_to_${m.unit}`,
          valueType: 'inferred',
        },
        evidence,
        confidence: 'medium',
        requiresHumanReview: true,
      };

      curr.unitAnomaly = anomaly;
      curr.status = 'suspected-unit-error';
      unitAnomalies.push(anomaly);

      issues.push({
        id: nextId('unit-suspect'),
        code: 'UNIT_INCONSISTENCY',
        severity: 'warning',
        title: `Suspected unit inconsistency in FY ${curr.financialYear} (not verified)`,
        whatWeFound: evidence,
        whatWeDid: `Preserved the reported values (${activeAccounts.rawRevenue} ${activeAccounts.unit} / ${activeAccounts.rawProfit} ${activeAccounts.unit}) and recorded an unverified inferred alternative (${m.unit}) for human review.`,
        filingIds: [activeAccounts.id, ...prev.filingIds, ...next.filingIds],
        requiresHumanReview: true,
      });
    } else {
      const anomaly: UnitAnomaly = {
        financialYear: curr.financialYear,
        filingId: activeAccounts.id,
        originalUnit: activeAccounts.unit,
        suggestedUnit: null,
        originalRevenueInr: curr.revenueInr,
        originalProfitInr: curr.profitInr!,
        inferredRevenueInr: null,
        inferredProfitInr: null,
        revenueProvenance: null,
        profitProvenance: null,
        evidence: `Reported revenue is >${UNIT_ERROR_THRESHOLD}x off both neighbouring years, and ${matches.length === 0 ? 'no single alternative unit' : 'multiple alternative units'} brought it within ${UNIT_FIT_THRESHOLD}x.`,
        confidence: 'low',
        requiresHumanReview: true,
      };
      curr.unitAnomaly = anomaly;
      curr.status = 'suspected-unit-error';
      unitAnomalies.push(anomaly);

      issues.push({
        id: nextId('unit-suspect'),
        code: 'UNIT_INCONSISTENCY',
        severity: 'warning',
        title: `Suspected unit inconsistency in FY ${curr.financialYear} (review needed)`,
        whatWeFound: anomaly.evidence,
        whatWeDid: 'Kept the reported figures unchanged and flagged for human review.',
        filingIds: [activeAccounts.id, ...prev.filingIds, ...next.filingIds],
        requiresHumanReview: true,
      });
    }
  }

  // Pass 2: Endpoint years (only one positive neighbour exists).
  // Skip if that single neighbour was already flagged in Pass 1 so we don't
  // cascade a false-positive warning onto a clean endpoint year (e.g. FY 2024-25).
  for (let i = 0; i < years.length; i += 1) {
    const curr = years[i];
    if (
      curr.status === 'missing' ||
      curr.revenueInr === null ||
      curr.revenueInr <= 0 ||
      !curr.provenance ||
      curr.unitAnomaly !== null
    ) {
      continue;
    }

    const { prev, next } = findNeighbours(i);
    if ((prev && next) || (!prev && !next)) continue;
    const nb = (prev ?? next)!;
    if (nb.unitAnomaly !== null && years.length >= 3) continue;

    const ratio = curr.revenueInr / nb.revenueInr!;
    if (ratio > UNIT_ERROR_THRESHOLD || ratio < 1 / UNIT_ERROR_THRESHOLD) {
      const activeAccounts = resolution.accountsByYear.get(curr.financialYear)!.active;
      const anomaly: UnitAnomaly = {
        financialYear: curr.financialYear,
        filingId: activeAccounts.id,
        originalUnit: activeAccounts.unit,
        suggestedUnit: null,
        originalRevenueInr: curr.revenueInr,
        originalProfitInr: curr.profitInr!,
        inferredRevenueInr: null,
        inferredProfitInr: null,
        revenueProvenance: null,
        profitProvenance: null,
        evidence: `Reported revenue is ${formatRatio(ratio)} of the single neighbouring year FY ${nb.financialYear}. Only one neighbour exists, so a unit correction cannot be inferred reliably.`,
        confidence: 'low',
        requiresHumanReview: true,
      };
      curr.unitAnomaly = anomaly;
      curr.status = 'suspected-unit-error';
      unitAnomalies.push(anomaly);

      issues.push({
        id: nextId('unit-suspect'),
        code: 'UNIT_INCONSISTENCY',
        severity: 'warning',
        title: `Suspected unit inconsistency in FY ${curr.financialYear} (review needed)`,
        whatWeFound: anomaly.evidence,
        whatWeDid: 'Kept the reported figures unchanged and flagged for human review.',
        filingIds: [activeAccounts.id, ...nb.filingIds],
        requiresHumanReview: true,
      });
    }
  }

  // Compute YoY only between immediately consecutive years that both have data.
  for (let i = 1; i < years.length; i += 1) {
    const prev = years[i - 1];
    const curr = years[i];
    const prevFY = parseFinancialYear(prev.financialYear)!;
    const currFY = parseFinancialYear(curr.financialYear)!;
    if (currFY.startYear === prevFY.startYear + 1) {
      curr.yoy = computeYoY(prev, curr);
    }
  }

  // Loan chronology check (same lender and amount). Never modify dates.
  const loanGroups = new Map<string, { lender: string; amountInr: number; reg: NormalizedLoanEvent[]; rep: NormalizedLoanEvent[] }>();
  for (const f of resolution.filings) {
    if (f.isUnknownForm || (f.form !== 'Loan registered' && f.form !== 'Loan repaid')) continue;
    const key = `${f.lender.toLowerCase()}::${f.amountInr}`;
    const group = loanGroups.get(key) ?? { lender: f.lender, amountInr: f.amountInr, reg: [], rep: [] };
    if (f.form === 'Loan registered') group.reg.push(f);
    else group.rep.push(f);
    loanGroups.set(key, group);
  }

  for (const group of loanGroups.values()) {
    if (group.reg.length === 0 || group.rep.length === 0) continue;
    const earliestReg = [...group.reg].sort((a, b) => a.filed.localeCompare(b.filed))[0];
    for (const rep of group.rep) {
      if (rep.filed < earliestReg.filed) {
        const gapDays = daysBetweenIso(rep.filed, earliestReg.filed);
        issues.push({
          id: nextId('loan-order'),
          code: 'LOAN_CHRONOLOGY',
          severity: 'warning',
          title: 'Loan repaid dated before registration',
          whatWeFound: `Filing ${rep.id} records repayment to ${group.lender} (${group.amountInr.toLocaleString('en-IN')} INR) on ${rep.filed}, which is ${gapDays} days before registration filing ${earliestReg.id} (${earliestReg.filed}). No loan ID links these records, so this may be a date error or an unmatched earlier loan.`,
          whatWeDid: 'Left both original dates unchanged and flagged for review.',
          filingIds: [earliestReg.id, rep.id],
          requiresHumanReview: true,
        });
      }
    }
  }

  return {
    years,
    lossYears,
    missingYears,
    unitAnomalies,
    issues,
  };
}
