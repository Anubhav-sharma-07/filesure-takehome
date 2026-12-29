export type MoneyUnit = 'rupees' | 'lakhs' | 'crores';

export type KnownFilingForm =
  | 'Incorporation'
  | 'Accounts'
  | 'Annual return'
  | 'Share allotment'
  | 'Loan registered'
  | 'Loan repaid'
  | 'Director joined'
  | 'Director left';

export type IssueSeverity = 'info' | 'warning' | 'error';

export type ValueType = 'reported' | 'inferred';

export interface Provenance {
  filingId: string;
  originalField: string;
  rawValue: number;
  originalUnit: MoneyUnit | 'inr';
  normalizedValue: number;
  transformationRule: string;
  valueType: ValueType;
}

export interface ValidationError {
  recordIndex: number;
  filingId: string | null;
  field: string;
  message: string;
  hint: string;
}

export interface RawFilingBase {
  id: string;
  form: string;
  filed: string;
  financial_year?: string | null;
  note?: string;
  [key: string]: unknown;
}

export interface ValidatedFilingEntry {
  recordIndex: number;
  raw: RawFilingBase;
  isUnknownForm: boolean;
  form: string;
  id: string;
  filedRaw: string;
}

export interface ValidationResult {
  ok: boolean;
  fatalError: ValidationError | null;
  company: string;
  note: string | null;
  validEntries: ValidatedFilingEntry[];
  errors: ValidationError[];
  totalInputCount: number;
}

export interface ParsedDate {
  iso: string;
  format: 'YYYY-MM-DD' | 'DD/MM/YYYY';
  year: number;
  month: number;
  day: number;
}

interface NormalizedBase {
  id: string;
  form: string;
  filed: string;
  filedRaw: string;
  dateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY';
  financialYear: string | null;
  eventFinancialYear: string;
  note: string | null;
  recordIndex: number;
  isUnknownForm: boolean;
  raw: Readonly<Record<string, unknown>>;
}

export interface NormalizedIncorporation extends NormalizedBase {
  form: 'Incorporation';
  isUnknownForm: false;
  directors: string[];
  capitalInr: number;
  capitalRaw: number;
}

export interface NormalizedAccounts extends NormalizedBase {
  form: 'Accounts';
  isUnknownForm: false;
  financialYear: string;
  unit: MoneyUnit;
  rawRevenue: number;
  rawProfit: number;
  revenueInr: number;
  profitInr: number;
  isMarkedRevised: boolean;
}

export interface NormalizedAnnualReturn extends NormalizedBase {
  form: 'Annual return';
  isUnknownForm: false;
  financialYear: string;
  shareholders: number;
}

export interface NormalizedShareAllotment extends NormalizedBase {
  form: 'Share allotment';
  isUnknownForm: false;
  shares: number;
  raisedInr: number;
  raisedRaw: number;
}

export interface NormalizedLoanEvent extends NormalizedBase {
  form: 'Loan registered' | 'Loan repaid';
  isUnknownForm: false;
  lender: string;
  amountInr: number;
  amountRaw: number;
}

export interface NormalizedDirectorEvent extends NormalizedBase {
  form: 'Director joined' | 'Director left';
  isUnknownForm: false;
  name: string;
}

export interface NormalizedUnknownFiling extends NormalizedBase {
  isUnknownForm: true;
}

export type NormalizedFiling =
  | NormalizedIncorporation
  | NormalizedAccounts
  | NormalizedAnnualReturn
  | NormalizedShareAllotment
  | NormalizedLoanEvent
  | NormalizedDirectorEvent
  | NormalizedUnknownFiling;

export interface StoryIssue {
  id: string;
  code:
    | 'VALIDATION_ERROR'
    | 'DUPLICATE_IDENTICAL'
    | 'DUPLICATE_CONFLICT'
    | 'UNKNOWN_FORM'
    | 'REVISED_ACCOUNTS'
    | 'AMBIGUOUS_REVISION'
    | 'MISSING_YEAR'
    | 'UNIT_INCONSISTENCY'
    | 'LOAN_CHRONOLOGY';
  severity: IssueSeverity;
  title: string;
  whatWeFound: string;
  whatWeDid: string;
  filingIds: string[];
  requiresHumanReview: boolean;
}

export interface SupersededFilingRecord {
  filingId: string;
  filed: string;
  unit: MoneyUnit;
  rawRevenue: number;
  rawProfit: number;
  revenueInr: number;
  profitInr: number;
  note: string | null;
}

export interface DuplicateConflictAudit {
  filingId: string;
  records: NormalizedFiling[];
  selectedFiling: NormalizedFiling;
  reason: string;
}

export interface ResolvedAccountsYear {
  financialYear: string;
  active: NormalizedAccounts;
  original: NormalizedAccounts;
  superseded: SupersededFilingRecord[];
  hasAmbiguousRevision: boolean;
}

export interface ResolutionResult {
  filings: NormalizedFiling[];
  accountsByYear: Map<string, ResolvedAccountsYear>;
  shareholdersByYear: Map<string, NormalizedAnnualReturn>;
  conflictHistory: DuplicateConflictAudit[];
  issues: StoryIssue[];
}

export interface UnitAnomaly {
  financialYear: string;
  filingId: string;
  originalUnit: MoneyUnit;
  suggestedUnit: MoneyUnit | null;
  originalRevenueInr: number;
  originalProfitInr: number;
  inferredRevenueInr: number | null;
  inferredProfitInr: number | null;
  revenueProvenance: Provenance | null;
  profitProvenance: Provenance | null;
  evidence: string;
  confidence: 'high' | 'medium' | 'low';
  requiresHumanReview: true;
}

export interface YoYChange {
  revenueDeltaInr: number | null;
  revenuePct: number | null;
  revenueLabel: string;
  profitDeltaInr: number | null;
  profitPct: number | null;
  profitLabel: string;
}

export interface AnalyzedYear {
  financialYear: string;
  status: 'reported' | 'revised' | 'missing' | 'suspected-unit-error';
  revenueInr: number | null;
  profitInr: number | null;
  isLoss: boolean;
  filed: string | null;
  filingIds: string[];
  shareholders: number | null;
  shareholdersFilingId: string | null;
  supersededFilings: SupersededFilingRecord[];
  unitAnomaly: UnitAnomaly | null;
  provenance: {
    revenue: Provenance;
    profit: Provenance;
  } | null;
  yoy: YoYChange | null;
}

export interface AnalysisResult {
  years: AnalyzedYear[];
  lossYears: string[];
  missingYears: string[];
  unitAnomalies: UnitAnomaly[];
  issues: StoryIssue[];
}

export interface StoryEvent {
  id: string;
  filingId: string;
  financialYear: string;
  filed: string;
  filedRaw: string;
  form: string;
  isUnknownForm: boolean;
  title: string;
  description: string;
  provenance: Provenance | null;
}

export interface StoryYear extends AnalyzedYear {
  sentence: string;
  events: StoryEvent[];
}

export interface StorySummary {
  verdict: string;
  firstYear: string | null;
  latestYear: string | null;
  latestRevenueInr: number | null;
  latestProfitInr: number | null;
  lossYearsCount: number;
  missingYearsCount: number;
  totalFilingsRead: number;
  skippedRecordsCount: number;
  issuesCount: number;
  needsReviewCount: number;
}

export interface StoryModel {
  ok: boolean;
  fatalError: ValidationError | null;
  company: {
    name: string;
    note: string | null;
  };
  years: StoryYear[];
  events: StoryEvent[];
  issues: StoryIssue[];
  conflictHistory: DuplicateConflictAudit[];
  summary: StorySummary;
}
