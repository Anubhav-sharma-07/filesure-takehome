import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronDown,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { formatDisplayDate, formatIsoDatesInText, pluralize } from '../lib/displayFormat.ts';
import type { DuplicateConflictAudit, StoryIssue, StoryYear } from '../lib/types.ts';

interface DataQualityProps {
  issues: StoryIssue[];
  conflictHistory: DuplicateConflictAudit[];
  years: StoryYear[];
}

function severityMeta(severity: StoryIssue['severity']) {
  switch (severity) {
    case 'error':
      return { className: 'badge badge--error', label: 'Skipped record', Icon: ShieldAlert };
    case 'warning':
      return { className: 'badge badge--warn', label: 'Review required', Icon: AlertTriangle };
    default:
      return { className: 'badge badge--accent', label: 'Informational', Icon: Info };
  }
}

function LedgerRow({ issue }: { issue: StoryIssue }) {
  const { className, label, Icon } = severityMeta(issue.severity);
  const uncertaintyText = issue.requiresHumanReview
    ? 'We cannot verify this from the supplied file alone. Check the original filing.'
    : 'No unresolved issue here. The original filing stays preserved in history.';

  return (
    <li className={`dq-row dq-row--${issue.severity}`}>
      <div className="dq-row__top">
        <div className="dq-row__heading">
          <h4 className="dq-row__title">{issue.title}</h4>
          <span className={className}>
            <Icon size={12} aria-hidden="true" />
            {label}
          </span>
        </div>
        {issue.filingIds.length > 0 && (
          <div className="dq-row__refs">
            {issue.filingIds.map((fid) => (
              <span key={fid} className="filing-ref">
                {fid}
              </span>
            ))}
          </div>
        )}
      </div>

      <p className="dq-row__summary">{formatIsoDatesInText(issue.whatWeFound)}</p>

      <details className="dq-disclosure">
        <summary className="dq-disclosure__summary">
          <span>What we did &amp; status</span>
          <ChevronDown size={15} aria-hidden="true" />
        </summary>
        <dl className="dq-details-grid">
          <div>
            <dt>What we did</dt>
            <dd>{formatIsoDatesInText(issue.whatWeDid)}</dd>
          </div>
          <div>
            <dt>Current status</dt>
            <dd>
              {issue.requiresHumanReview
                ? 'Needs human review (original kept)'
                : 'Handled automatically (original kept)'}
            </dd>
          </div>
          <div className="dq-details-full">
            <dt>What remains uncertain</dt>
            <dd>{uncertaintyText}</dd>
          </div>
        </dl>
      </details>
    </li>
  );
}

export function DataQuality({ issues, conflictHistory, years }: DataQualityProps) {
  const reviewIssues = issues.filter((i) => i.requiresHumanReview);
  const infoIssues = issues.filter((i) => !i.requiresHumanReview);
  const supersededRows = years.flatMap((y) =>
    y.supersededFilings.map((sup) => ({ financialYear: y.financialYear, sup })),
  );
  const preservedCount = conflictHistory.length + supersededRows.length;

  return (
    <section id="data-quality" className="ed-chapter" aria-labelledby="quality-heading">
      <div className="ed-chapter__header">
        <span className="brief-eyebrow">03 / Data problems</span>
        <h2 id="quality-heading" className="section-title">
          Data problems
        </h2>
        <p className="section-subtitle">
          Every duplicate, revision, missing year, date mismatch, unrecognised form, and suspected
          unit error we found — and exactly how we handled it.
        </p>
      </div>

      <div className="dq-summary-strip" aria-label="Data problems summary counts">
        <div className="dq-summary-item">
          <span className="dq-summary-item__num tabular-nums">{reviewIssues.length}</span>
          <span className="dq-summary-item__label">Needs review</span>
        </div>
        <div className="dq-summary-item">
          <span className="dq-summary-item__num tabular-nums">{infoIssues.length}</span>
          <span className="dq-summary-item__label">Handled automatically</span>
        </div>
        <div className="dq-summary-item">
          <span className="dq-summary-item__num tabular-nums">{preservedCount}</span>
          <span className="dq-summary-item__label">
            {preservedCount === 1 ? 'Earlier record kept' : 'Earlier records kept'}
          </span>
        </div>
      </div>

      {issues.length === 0 ? (
        <p className="section-subtitle">No data problems were found in these filings.</p>
      ) : (
        <div className="dq-groups">
          {reviewIssues.length > 0 && (
            <div className="dq-group">
              <h3 className="dq-group__heading">
                <AlertTriangle size={14} className="quality-group__icon--warn" aria-hidden="true" />
                Needs review ({reviewIssues.length})
              </h3>
              <ul className="dq-ledger">
                {reviewIssues.map((issue) => (
                  <LedgerRow key={issue.id} issue={issue} />
                ))}
              </ul>
            </div>
          )}

          {infoIssues.length > 0 && (
            <div className="dq-group">
              <h3 className="dq-group__heading">
                <CheckCircle2 size={14} className="quality-group__icon--accent" aria-hidden="true" />
                Handled automatically ({infoIssues.length})
              </h3>
              <ul className="dq-ledger">
                {infoIssues.map((issue) => (
                  <LedgerRow key={issue.id} issue={issue} />
                ))}
              </ul>
            </div>
          )}

          {preservedCount > 0 && (
            <div className="dq-group">
              <h3 className="dq-group__heading">
                <Archive size={14} className="quality-group__icon--muted" aria-hidden="true" />
                Earlier records kept ({preservedCount})
              </h3>
              <ul className="dq-ledger">
                {supersededRows.map(({ financialYear, sup }) => (
                  <li key={`${financialYear}-${sup.filingId}`} className="dq-row dq-row--preserved">
                    <div className="dq-row__top">
                      <div className="dq-row__heading">
                        <h4 className="dq-row__title">
                          Earlier accounts for FY {financialYear}
                        </h4>
                        <span className="badge badge--neutral">Kept for history</span>
                      </div>
                      <span className="filing-ref">{sup.filingId}</span>
                    </div>
                    <p className="dq-row__summary tabular-nums">
                      Filed {formatDisplayDate(sup.filed)}
                      {sup.note ? ` (${sup.note})` : ''}: reported revenue {sup.rawRevenue}{' '}
                      {sup.unit}, profit {sup.rawProfit} {sup.unit}. Replaced by the later filing
                      for the headline numbers, but kept here for reference.
                    </p>
                  </li>
                ))}

                {conflictHistory.map((conflict) => (
                  <li key={conflict.filingId} className="dq-row dq-row--warning">
                    <div className="dq-row__top">
                      <div className="dq-row__heading">
                        <h4 className="dq-row__title">
                          Conflicting records kept ({pluralize(conflict.records.length, 'copy', 'copies')})
                        </h4>
                        <span className="badge badge--warn">
                          <AlertTriangle size={12} aria-hidden="true" />
                          Needs review
                        </span>
                      </div>
                      <span className="filing-ref">{conflict.filingId}</span>
                    </div>
                    <p className="dq-row__summary">{conflict.reason}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
