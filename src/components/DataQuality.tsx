import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ShieldCheck,
} from 'lucide-react';
import { formatInrCompact } from '../lib/buildStory.ts';
import { formatDisplayDate, formatIsoDatesInText, pluralize } from '../lib/displayFormat.ts';
import type { DuplicateConflictAudit, StoryIssue, StoryYear } from '../lib/types.ts';

interface DataQualityProps {
  issues: StoryIssue[];
  conflictHistory: DuplicateConflictAudit[];
  years: StoryYear[];
}

type AuditFilter = 'all' | 'review' | 'auto' | 'preserved';

const ISSUE_CATEGORY_LABEL: Record<StoryIssue['code'], string> = {
  VALIDATION_ERROR: 'Skipped record',
  DUPLICATE_IDENTICAL: 'Duplicate copy',
  DUPLICATE_CONFLICT: 'Conflicting copy',
  UNKNOWN_FORM: 'Unrecognised form',
  REVISED_ACCOUNTS: 'Revised filing',
  AMBIGUOUS_REVISION: 'Same-date revision',
  MISSING_YEAR: 'Missing data',
  UNIT_INCONSISTENCY: 'Unit review',
  LOAN_CHRONOLOGY: 'Date sequence',
};

function findYearForIssue(issue: StoryIssue, years: StoryYear[]): StoryYear | null {
  // 1. Exact unit-anomaly match
  if (issue.code === 'UNIT_INCONSISTENCY') {
    const byAnomaly = years.find(
      (y) =>
        y.unitAnomaly &&
        (issue.filingIds.includes(y.unitAnomaly.filingId) ||
          issue.title.includes(y.financialYear)),
    );
    if (byAnomaly) return byAnomaly;
  }

  // 2. Subject financial year named directly in the title
  const byTitle = years.find((y) => issue.title.includes(y.financialYear));
  if (byTitle) return byTitle;

  // 3. Primary filing ID match for account-level issues
  if (issue.code === 'REVISED_ACCOUNTS' || issue.code === 'AMBIGUOUS_REVISION') {
    const byFiling = years.find((y) => y.filingIds.some((fid) => issue.filingIds.includes(fid)));
    if (byFiling) return byFiling;
  }

  return null;
}

interface LedgerRowProps {
  issue: StoryIssue;
  years: StoryYear[];
}

function LedgerRow({ issue, years }: LedgerRowProps) {
  const matchedYear = findYearForIssue(issue, years);
  const unitAnomaly =
    issue.code === 'UNIT_INCONSISTENCY' ? (matchedYear?.unitAnomaly ?? null) : null;
  const uncertaintyText = issue.requiresHumanReview
    ? 'Cannot be confirmed from the supplied file alone. Verify against the original filing.'
    : 'No unresolved issue remains. The original record is preserved in history.';

  return (
    <li className={`dq-row dq-row--${issue.severity}`}>
      <div className="dq-row__top">
        <div className="dq-row__heading">
          <span className="dq-category-tag">{ISSUE_CATEGORY_LABEL[issue.code]}</span>
          <h4 className="dq-row__title">{issue.title}</h4>
        </div>

        {issue.filingIds.length > 0 && (
          <div className="dq-row__refs" aria-label="Source filing references">
            {issue.filingIds.map((fid) => (
              <span key={fid} className="filing-ref">
                {fid}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* What we found & What we did — ALWAYS visible by default */}
      <div className="dq-pair">
        <div className="dq-pair__col">
          <p className="dq-field-label">What we found</p>
          <p className="dq-field-text">{formatIsoDatesInText(issue.whatWeFound)}</p>
        </div>
        <div className="dq-pair__col">
          <p className="dq-field-label">What we did</p>
          <p className="dq-field-text">{formatIsoDatesInText(issue.whatWeDid)}</p>
        </div>
      </div>

      {/* Embedded compact comparison table for suspected unit inconsistency */}
      {unitAnomaly && (
        <div className="dq-evidence-box">
          <table className="unit-compare-table">
            <caption className="sr-only">
              Reported versus unverified alternative unit comparison for FY {unitAnomaly.financialYear}
            </caption>
            <thead>
              <tr>
                <th scope="col">Basis</th>
                <th scope="col" className="col-num">
                  Revenue
                </th>
                <th scope="col" className="col-num">
                  Profit
                </th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">
                  Reported <span className="unit-compare-sub">({unitAnomaly.originalUnit})</span>
                </th>
                <td className="col-num tabular-nums">
                  {formatInrCompact(unitAnomaly.originalRevenueInr)}
                </td>
                <td className="col-num tabular-nums">
                  {formatInrCompact(unitAnomaly.originalProfitInr)}
                </td>
                <td>Used in report</td>
              </tr>
              {unitAnomaly.suggestedUnit &&
                unitAnomaly.inferredRevenueInr !== null &&
                unitAnomaly.inferredProfitInr !== null && (
                  <tr className="unit-compare-alt">
                    <th scope="row">
                      If {unitAnomaly.suggestedUnit}*{' '}
                      <span className="unit-compare-sub">(hypothesis)</span>
                    </th>
                    <td className="col-num tabular-nums">
                      {formatInrCompact(unitAnomaly.inferredRevenueInr)}
                    </td>
                    <td className="col-num tabular-nums">
                      {formatInrCompact(unitAnomaly.inferredProfitInr)}
                    </td>
                    <td>Unverified — review required</td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>
      )}

      <div className="dq-row__foot">
        <span
          className={`dq-foot-status ${issue.requiresHumanReview ? 'dq-foot-status--warn' : 'dq-foot-status--ok'}`}
        >
          {issue.requiresHumanReview
            ? 'Human verification required'
            : 'Handled automatically · original kept'}
        </span>

        {matchedYear && (
          <a href={`#fy-${matchedYear.financialYear}`} className="dq-jump-link">
            Jump to FY {matchedYear.financialYear.replace('-', '–')}
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        )}
      </div>

      <details className="dq-disclosure">
        <summary className="dq-disclosure__summary">
          <span>Uncertainty &amp; review note</span>
          <ChevronDown size={14} aria-hidden="true" />
        </summary>
        <p className="dq-disclosure__text">{uncertaintyText}</p>
      </details>
    </li>
  );
}

export function DataQuality({ issues, conflictHistory, years }: DataQualityProps) {
  const [filter, setFilter] = useState<AuditFilter>('all');

  const reviewIssues = useMemo(() => issues.filter((i) => i.requiresHumanReview), [issues]);
  const autoIssues = useMemo(() => issues.filter((i) => !i.requiresHumanReview), [issues]);
  const supersededRows = useMemo(
    () =>
      years.flatMap((y) =>
        y.supersededFilings.map((sup) => ({ financialYear: y.financialYear, sup })),
      ),
    [years],
  );
  const preservedCount = conflictHistory.length + supersededRows.length;
  const totalCount = reviewIssues.length + autoIssues.length + preservedCount;

  const showReview = (filter === 'all' || filter === 'review') && reviewIssues.length > 0;
  const showAuto = (filter === 'all' || filter === 'auto') && autoIssues.length > 0;
  const showPreserved = (filter === 'all' || filter === 'preserved') && preservedCount > 0;

  return (
    <section id="data-quality" className="ed-chapter" aria-labelledby="quality-heading">
      <div className="ed-chapter__header">
        <span className="brief-eyebrow">03 / Data problems</span>
        <h2 id="quality-heading" className="section-title">
          Audit findings &amp; data integrity ledger
        </h2>
        <p className="section-subtitle">
          Every missing year, duplicate copy, revised filing, date inversion, unrecognised form,
          and suspected unit error — showing what was found and what FileSure did by default.
        </p>
      </div>

      {totalCount === 0 ? (
        <p className="section-subtitle">No data problems were found in these filings.</p>
      ) : (
        <div className="dq-layout">
          {/* Left compact triage rail */}
          <aside className="dq-rail" aria-label="Filter audit findings">
            <p className="dq-rail__heading">Filter ledger</p>
            <div className="dq-rail__list" role="group" aria-label="Finding categories">
              <button
                type="button"
                aria-pressed={filter === 'all'}
                className={`dq-rail__btn ${filter === 'all' ? 'dq-rail__btn--active' : ''}`}
                onClick={() => setFilter('all')}
              >
                <span className="dq-rail__label">All findings</span>
                <span className="dq-rail__count tabular-nums">{totalCount}</span>
              </button>

              <button
                type="button"
                aria-pressed={filter === 'review'}
                className={`dq-rail__btn ${filter === 'review' ? 'dq-rail__btn--active' : ''}`}
                onClick={() => setFilter('review')}
              >
                <span className="dq-rail__label">
                  <span className="dq-dot dq-dot--warn" aria-hidden="true" />
                  Needs review
                </span>
                <span className="dq-rail__count tabular-nums">{reviewIssues.length}</span>
              </button>

              <button
                type="button"
                aria-pressed={filter === 'auto'}
                className={`dq-rail__btn ${filter === 'auto' ? 'dq-rail__btn--active' : ''}`}
                onClick={() => setFilter('auto')}
              >
                <span className="dq-rail__label">
                  <span className="dq-dot dq-dot--ok" aria-hidden="true" />
                  Handled automatically
                </span>
                <span className="dq-rail__count tabular-nums">{autoIssues.length}</span>
              </button>

              <button
                type="button"
                aria-pressed={filter === 'preserved'}
                className={`dq-rail__btn ${filter === 'preserved' ? 'dq-rail__btn--active' : ''}`}
                onClick={() => setFilter('preserved')}
              >
                <span className="dq-rail__label">
                  <span className="dq-dot dq-dot--muted" aria-hidden="true" />
                  Earlier records kept
                </span>
                <span className="dq-rail__count tabular-nums">{preservedCount}</span>
              </button>
            </div>

            <div className="dq-rail__assurance">
              <ShieldCheck size={15} aria-hidden="true" />
              <p>
                Original reported values are never silently overwritten. Every figure stays traced
                to its source filing ID.
              </p>
            </div>
          </aside>

          {/* Right forensic audit ledger */}
          <div className="dq-stream">
            {showReview && (
              <div className="dq-group">
                <h3 className="dq-group__heading">
                  <AlertTriangle size={14} className="quality-group__icon--warn" aria-hidden="true" />
                  <span>
                    Needs review · {pluralize(reviewIssues.length, 'item')} require human
                    verification
                  </span>
                </h3>
                <ul className="dq-ledger">
                  {reviewIssues.map((issue) => (
                    <LedgerRow key={issue.id} issue={issue} years={years} />
                  ))}
                </ul>
              </div>
            )}

            {showAuto && (
              <div className="dq-group">
                <h3 className="dq-group__heading">
                  <CheckCircle2
                    size={14}
                    className="quality-group__icon--accent"
                    aria-hidden="true"
                  />
                  <span>
                    Handled automatically · {pluralize(autoIssues.length, 'item')} (originals kept)
                  </span>
                </h3>
                <ul className="dq-ledger">
                  {autoIssues.map((issue) => (
                    <LedgerRow key={issue.id} issue={issue} years={years} />
                  ))}
                </ul>
              </div>
            )}

            {showPreserved && (
              <div className="dq-group">
                <h3 className="dq-group__heading">
                  <Archive size={14} className="quality-group__icon--muted" aria-hidden="true" />
                  <span>Earlier records kept ({preservedCount})</span>
                </h3>
                <ul className="dq-ledger">
                  {supersededRows.map(({ financialYear, sup }) => (
                    <li
                      key={`${financialYear}-${sup.filingId}`}
                      className="dq-row dq-row--preserved"
                    >
                      <div className="dq-row__top">
                        <div className="dq-row__heading">
                          <span className="dq-category-tag">Superseded filing</span>
                          <h4 className="dq-row__title">
                            Earlier accounts for FY {financialYear.replace('-', '–')}
                          </h4>
                        </div>
                        <span className="filing-ref">{sup.filingId}</span>
                      </div>

                      <div className="dq-pair">
                        <div className="dq-pair__col">
                          <p className="dq-field-label">What we found</p>
                          <p className="dq-field-text tabular-nums">
                            Filed {formatDisplayDate(sup.filed)}
                            {sup.note ? ` (${sup.note})` : ''}: reported revenue {sup.rawRevenue}{' '}
                            {sup.unit}, profit {sup.rawProfit} {sup.unit}.
                          </p>
                        </div>
                        <div className="dq-pair__col">
                          <p className="dq-field-label">What we did</p>
                          <p className="dq-field-text">
                            Selected the later filing for headline figures while preserving this
                            earlier version for audit history.
                          </p>
                        </div>
                      </div>

                      <div className="dq-row__foot">
                        <span className="dq-foot-status dq-foot-status--muted">
                          Preserved for history · not used in headline totals
                        </span>
                        <a href={`#fy-${financialYear}`} className="dq-jump-link">
                          Jump to FY {financialYear.replace('-', '–')}
                          <ArrowUpRight size={13} aria-hidden="true" />
                        </a>
                      </div>
                    </li>
                  ))}

                  {conflictHistory.map((conflict) => (
                    <li key={conflict.filingId} className="dq-row dq-row--warning">
                      <div className="dq-row__top">
                        <div className="dq-row__heading">
                          <span className="dq-category-tag">Conflicting copy</span>
                          <h4 className="dq-row__title">
                            Conflicting records kept (
                            {pluralize(conflict.records.length, 'copy', 'copies')})
                          </h4>
                        </div>
                        <span className="filing-ref">{conflict.filingId}</span>
                      </div>

                      <div className="dq-pair">
                        <div className="dq-pair__col">
                          <p className="dq-field-label">What we found</p>
                          <p className="dq-field-text">{formatIsoDatesInText(conflict.reason)}</p>
                        </div>
                        <div className="dq-pair__col">
                          <p className="dq-field-label">What we did</p>
                          <p className="dq-field-text">
                            Kept every conflicting copy in history rather than silently discarding
                            data.
                          </p>
                        </div>
                      </div>

                      <div className="dq-row__foot">
                        <span className="dq-foot-status dq-foot-status--warn">
                          Human verification required
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {!showReview && !showAuto && !showPreserved && (
              <p className="section-subtitle">No entries match this filter.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
