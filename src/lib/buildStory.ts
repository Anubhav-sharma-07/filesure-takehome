import type {
  NormalizedFiling,
  StoryEvent,
  StoryModel,
  StorySummary,
  StoryYear,
} from './types.ts';
import { validateInput } from './validate.ts';
import { normalizeFilings } from './normalize.ts';
import { resolveFilings } from './resolve.ts';
import { analyzeResolution } from './analyze.ts';

export function formatInrCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10_000_000) {
    const val = Number((abs / 10_000_000).toFixed(2));
    return `${sign}₹${val} Cr`;
  }
  if (abs >= 100_000) {
    const val = Number((abs / 100_000).toFixed(2));
    return `${sign}₹${val} lakh`;
  }
  return `${sign}₹${abs.toLocaleString('en-IN')}`;
}

function buildEvent(f: NormalizedFiling, index: number): StoryEvent {
  if (f.isUnknownForm) {
    return {
      id: `evt-${index + 1}`,
      filingId: f.id,
      financialYear: f.eventFinancialYear,
      filed: f.filed,
      filedRaw: f.filedRaw,
      form: f.form,
      isUnknownForm: true,
      title: 'Unrecognised filing',
      description: `Unrecognised form "${f.form}" filed on ${f.filed} (excluded from calculations).`,
      provenance: null,
    };
  }

  switch (f.form) {
    case 'Incorporation':
      return {
        id: `evt-${index + 1}`,
        filingId: f.id,
        financialYear: f.eventFinancialYear,
        filed: f.filed,
        filedRaw: f.filedRaw,
        form: f.form,
        isUnknownForm: false,
        title: 'Company incorporated',
        description: `Incorporated on ${f.filed} with initial directors ${f.directors.join(', ')} and capital ${formatInrCompact(f.capitalInr)}.`,
        provenance: {
          filingId: f.id,
          originalField: 'capital_inr',
          rawValue: f.capitalRaw,
          originalUnit: 'inr',
          normalizedValue: f.capitalInr,
          transformationRule: 'round_inr',
          valueType: 'reported',
        },
      };
    case 'Accounts':
      return {
        id: `evt-${index + 1}`,
        filingId: f.id,
        financialYear: f.eventFinancialYear,
        filed: f.filed,
        filedRaw: f.filedRaw,
        form: f.form,
        isUnknownForm: false,
        title: f.isMarkedRevised
          ? `FY ${f.financialYear} revised accounts filed`
          : `FY ${f.financialYear} accounts filed`,
        description: `Reported revenue ${formatInrCompact(f.revenueInr)} and profit ${formatInrCompact(f.profitInr)} for FY ${f.financialYear} (filed ${f.filed}).`,
        provenance: {
          filingId: f.id,
          originalField: 'revenue',
          rawValue: f.rawRevenue,
          originalUnit: f.unit,
          normalizedValue: f.revenueInr,
          transformationRule: 'normalized_accounts_event',
          valueType: 'reported',
        },
      };
    case 'Annual return':
      return {
        id: `evt-${index + 1}`,
        filingId: f.id,
        financialYear: f.eventFinancialYear,
        filed: f.filed,
        filedRaw: f.filedRaw,
        form: f.form,
        isUnknownForm: false,
        title: `FY ${f.financialYear} annual return filed`,
        description: `Reported ${f.shareholders} shareholder(s) for FY ${f.financialYear}.`,
        provenance: null,
      };
    case 'Share allotment':
      return {
        id: `evt-${index + 1}`,
        filingId: f.id,
        financialYear: f.eventFinancialYear,
        filed: f.filed,
        filedRaw: f.filedRaw,
        form: f.form,
        isUnknownForm: false,
        title: 'Shares allotted',
        description: `Allotted ${f.shares.toLocaleString('en-IN')} shares raising ${formatInrCompact(f.raisedInr)}.`,
        provenance: {
          filingId: f.id,
          originalField: 'raised_inr',
          rawValue: f.raisedRaw,
          originalUnit: 'inr',
          normalizedValue: f.raisedInr,
          transformationRule: 'round_inr',
          valueType: 'reported',
        },
      };
    case 'Loan registered':
      return {
        id: `evt-${index + 1}`,
        filingId: f.id,
        financialYear: f.eventFinancialYear,
        filed: f.filed,
        filedRaw: f.filedRaw,
        form: f.form,
        isUnknownForm: false,
        title: 'Loan registered',
        description: `Loan of ${formatInrCompact(f.amountInr)} registered with ${f.lender}.`,
        provenance: {
          filingId: f.id,
          originalField: 'amount_inr',
          rawValue: f.amountRaw,
          originalUnit: 'inr',
          normalizedValue: f.amountInr,
          transformationRule: 'round_inr',
          valueType: 'reported',
        },
      };
    case 'Loan repaid':
      return {
        id: `evt-${index + 1}`,
        filingId: f.id,
        financialYear: f.eventFinancialYear,
        filed: f.filed,
        filedRaw: f.filedRaw,
        form: f.form,
        isUnknownForm: false,
        title: 'Loan repaid',
        description: `Loan of ${formatInrCompact(f.amountInr)} marked repaid with ${f.lender}.`,
        provenance: {
          filingId: f.id,
          originalField: 'amount_inr',
          rawValue: f.amountRaw,
          originalUnit: 'inr',
          normalizedValue: f.amountInr,
          transformationRule: 'round_inr',
          valueType: 'reported',
        },
      };
    case 'Director joined':
      return {
        id: `evt-${index + 1}`,
        filingId: f.id,
        financialYear: f.eventFinancialYear,
        filed: f.filed,
        filedRaw: f.filedRaw,
        form: f.form,
        isUnknownForm: false,
        title: 'Director joined',
        description: `${f.name} joined as a director.`,
        provenance: null,
      };
    case 'Director left':
      return {
        id: `evt-${index + 1}`,
        filingId: f.id,
        financialYear: f.eventFinancialYear,
        filed: f.filed,
        filedRaw: f.filedRaw,
        form: f.form,
        isUnknownForm: false,
        title: 'Director left',
        description: `${f.name} stepped down as a director.`,
        provenance: null,
      };
  }
}

function buildYearSentence(y: {
  financialYear: string;
  status: StoryYear['status'];
  revenueInr: number | null;
  profitInr: number | null;
  yoy: StoryYear['yoy'];
  unitAnomaly: StoryYear['unitAnomaly'];
}): string {
  if (y.status === 'missing') {
    return `No Accounts filing is present for FY ${y.financialYear}.`;
  }
  const revText = formatInrCompact(y.revenueInr ?? 0);
  const profVal = y.profitInr ?? 0;
  const profText = profVal < 0 ? `a loss of ${formatInrCompact(Math.abs(profVal))}` : `a profit of ${formatInrCompact(profVal)}`;
  const hasNumericYoY = Boolean(y.yoy && y.yoy.revenuePct !== null);
  const yoyInline = hasNumericYoY && y.yoy ? ` (revenue ${y.yoy.revenueLabel} from the prior year)` : '';
  const yoyTrailing =
    y.yoy && !hasNumericYoY && y.status !== 'suspected-unit-error'
      ? ` ${y.yoy.revenueLabel.replace('comparison unavailable', 'comparison is unavailable')}`
      : '';
  const unitNote =
    y.status === 'suspected-unit-error' && y.unitAnomaly?.suggestedUnit
      ? ` Suspected unit issue flagged for review (reported as ${y.unitAnomaly.originalUnit}; unverified alternative suggests ${y.unitAnomaly.suggestedUnit}).`
      : y.status === 'suspected-unit-error'
        ? ' Suspected unit inconsistency flagged for review.'
        : '';
  const revNote = y.status === 'revised' ? ' Figures reflect the later revised filing.' : '';

  return `In FY ${y.financialYear}, reported revenue was ${revText}${yoyInline} with ${profText}.${revNote}${yoyTrailing}${unitNote}`;
}

function buildSummary(
  years: readonly StoryYear[],
  lossYearsCount: number,
  missingYearsCount: number,
  totalFilingsRead: number,
  skippedRecordsCount: number,
  issues: StoryModel['issues'],
): StorySummary {
  const withData = years.filter((y) => y.status !== 'missing');
  const needsReviewCount = issues.filter((i) => i.requiresHumanReview).length;

  if (withData.length === 0) {
    return {
      verdict: 'No financial accounts filings were found in this dataset.',
      firstYear: null,
      latestYear: null,
      latestRevenueInr: null,
      latestProfitInr: null,
      lossYearsCount: 0,
      missingYearsCount: 0,
      totalFilingsRead,
      skippedRecordsCount,
      issuesCount: issues.length,
      needsReviewCount,
    };
  }

  const first = withData[0];
  const latest = withData[withData.length - 1];
  const latestProfitText =
    (latest.profitInr ?? 0) < 0
      ? `a loss of ${formatInrCompact(Math.abs(latest.profitInr ?? 0))}`
      : `a profit of ${formatInrCompact(latest.profitInr ?? 0)}`;
  const lossSummary =
    lossYearsCount === 0
      ? 'no loss years'
      : lossYearsCount === 1
        ? '1 loss year'
        : `${lossYearsCount} loss years`;

  const unitAnomalyYears = years
    .filter((y) => y.status === 'suspected-unit-error')
    .map((y) => `FY ${y.financialYear}`);

  const qualifications: string[] = [];
  if (missingYearsCount > 0) {
    qualifications.push(
      missingYearsCount === 1
        ? '1 financial year is missing'
        : `${missingYearsCount} financial years are missing`,
    );
  }
  if (unitAnomalyYears.length > 0) {
    const verb = unitAnomalyYears.length === 1 ? 'has' : 'have';
    qualifications.push(
      `${unitAnomalyYears.join(', ')} ${verb} an unverified suspected unit issue flagged for review`,
    );
  }
  const qualificationText =
    qualifications.length > 0 ? ` Data note: ${qualifications.join(' and ')}.` : '';

  let verdict: string;
  if (withData.length === 1) {
    verdict = `Single year reported (${latest.financialYear}): revenue ${formatInrCompact(latest.revenueInr ?? 0)} with ${latestProfitText}.${qualificationText}`;
  } else {
    const firstIsSuspected = first.status === 'suspected-unit-error';
    const latestIsSuspected = latest.status === 'suspected-unit-error';
    if (firstIsSuspected || latestIsSuspected) {
      verdict = `Across FY ${first.financialYear} to FY ${latest.financialYear}, reported figures are incomplete or uncertain due to a suspected unit issue; latest reported year shows ${latestProfitText}, with ${lossSummary}.${qualificationText}`;
    } else {
      verdict = `From FY ${first.financialYear} to FY ${latest.financialYear}, reported revenue moved from ${formatInrCompact(first.revenueInr ?? 0)} to ${formatInrCompact(latest.revenueInr ?? 0)}, latest year shows ${latestProfitText}, with ${lossSummary}.${qualificationText}`;
    }
  }

  return {
    verdict,
    firstYear: first.financialYear,
    latestYear: latest.financialYear,
    latestRevenueInr: latest.revenueInr,
    latestProfitInr: latest.profitInr,
    lossYearsCount,
    missingYearsCount,
    totalFilingsRead,
    skippedRecordsCount,
    issuesCount: issues.length,
    needsReviewCount,
  };
}

/**
 * Full deterministic pipeline:
 * Raw JSON/object -> validate -> normalize -> resolve -> analyze -> StoryModel
 */
export function buildStory(rawInput: unknown): StoryModel {
  const validation = validateInput(rawInput);

  if (!validation.ok) {
    return {
      ok: false,
      fatalError: validation.fatalError,
      company: {
        name: validation.company,
        note: validation.note,
      },
      years: [],
      events: [],
      issues: [],
      conflictHistory: [],
      summary: {
        verdict: validation.fatalError?.message ?? 'Unable to read filings data.',
        firstYear: null,
        latestYear: null,
        latestRevenueInr: null,
        latestProfitInr: null,
        lossYearsCount: 0,
        missingYearsCount: 0,
        totalFilingsRead: 0,
        skippedRecordsCount: 0,
        issuesCount: 0,
        needsReviewCount: 0,
      },
    };
  }

  const normalized = normalizeFilings(validation.validEntries);
  const resolution = resolveFilings(normalized, validation.errors);
  const analysis = analyzeResolution(resolution);

  const events = resolution.filings.map((f, idx) => buildEvent(f, idx));
  const eventsByFy = new Map<string, StoryEvent[]>();
  for (const evt of events) {
    const list = eventsByFy.get(evt.financialYear) ?? [];
    list.push(evt);
    eventsByFy.set(evt.financialYear, list);
  }

  const years: StoryYear[] = analysis.years.map((y) => ({
    ...y,
    sentence: buildYearSentence(y),
    events: eventsByFy.get(y.financialYear) ?? [],
  }));

  const summary = buildSummary(
    years,
    analysis.lossYears.length,
    analysis.missingYears.length,
    validation.totalInputCount,
    validation.errors.length,
    analysis.issues,
  );

  return {
    ok: true,
    fatalError: null,
    company: {
      name: validation.company,
      note: validation.note,
    },
    years,
    events,
    issues: analysis.issues,
    conflictHistory: resolution.conflictHistory,
    summary,
  };
}
