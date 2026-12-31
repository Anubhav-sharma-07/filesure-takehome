import { AlertTriangle, Archive, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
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

function IssueCard({ issue }: { issue: StoryIssue }) {
  const { className, label, Icon } = severityMeta(issue.severity);
  return (
    <li className={`issue-card issue-card--${issue.severity}`}>
      <div className="issue-card__header">
        <h4 className="issue-card__title">{issue.title}</h4>
        <span className={className}>
          <Icon size={12} aria-hidden="true" />
          {label}
        </span>
      </div>
      <dl className="issue-steps">
        <div className="issue-step">
          <dt>Evidence</dt>
          <dd>{issue.filingIds.length > 0 ? issue.filingIds.join(', ') : 'No filing ID'}</dd>
        </div>
        <div className="issue-step">
          <dt>Detected</dt>
          <dd>{issue.whatWeFound}</dd>
        </div>
        <div className="issue-step">
          <dt>Engine action</dt>
          <dd>{issue.whatWeDid}</dd>
        </div>
        <div className="issue-step">
          <dt>Status</dt>
          <dd>
            {issue.requiresHumanReview
              ? 'Unresolved — requires human review'
              : 'Handled automatically (original source retained)'}
          </dd>
        </div>
      </dl>
    </li>
  );
}

export function DataQuality({ issues, conflictHistory, years }: DataQualityProps) {
  const reviewIssues = issues.filter((i) => i.requiresHumanReview);
  const infoIssues = issues.filter((i) => !i.requiresHumanReview);
  const supersededCount = years.reduce((sum, y) => sum + y.supersededFilings.length, 0);

  return (
    <section id="data-quality" className="section-card" aria-labelledby="quality-heading">
      <div className="section-header">
        <h2 id="quality-heading" className="section-title">
          Data quality &amp; audit log
        </h2>
        <p className="section-subtitle">
          Every duplicate, revision, gap, chronology mismatch, and suspected unit issue is surfaced
          with original evidence, engine action, and review status. Nothing is silently altered.
        </p>
      </div>

      <div className="quality-stats" aria-label="Data quality summary">
        <div className="quality-stat">
          <span className="quality-stat__num tabular-nums">{reviewIssues.length}</span>
          <span className="quality-stat__label">Review required</span>
        </div>
        <div className="quality-stat">
          <span className="quality-stat__num tabular-nums">{infoIssues.length}</span>
          <span className="quality-stat__label">Informational / handled</span>
        </div>
        <div className="quality-stat">
          <span className="quality-stat__num tabular-nums">
            {conflictHistory.length + supersededCount}
          </span>
          <span className="quality-stat__label">Preserved prior / conflict records</span>
        </div>
      </div>

      {issues.length === 0 ? (
        <p className="section-subtitle">No data quality issues were found in these filings.</p>
      ) : (
        <div className="quality-groups">
          {reviewIssues.length > 0 && (
            <div className="quality-group">
              <h3 className="quality-group__heading">
                <AlertTriangle size={15} className="quality-group__icon--warn" aria-hidden="true" />
                Review required / unresolved ({reviewIssues.length})
              </h3>
              <ul className="issues-list">
                {reviewIssues.map((issue) => (
                  <IssueCard key={issue.id} issue={issue} />
                ))}
              </ul>
            </div>
          )}

          {infoIssues.length > 0 && (
            <div className="quality-group">
              <h3 className="quality-group__heading">
                <CheckCircle2 size={15} className="quality-group__icon--accent" aria-hidden="true" />
                Informational / handled ({infoIssues.length})
              </h3>
              <ul className="issues-list">
                {infoIssues.map((issue) => (
                  <IssueCard key={issue.id} issue={issue} />
                ))}
              </ul>
            </div>
          )}

          {(conflictHistory.length > 0 || supersededCount > 0) && (
            <div className="quality-group">
              <h3 className="quality-group__heading">
                <Archive size={15} className="quality-group__icon--muted" aria-hidden="true" />
                Preserved source evidence
              </h3>
              <div className="evidence-note">
                {supersededCount > 0 && (
                  <p>
                    <strong>{supersededCount} superseded Accounts filing(s)</strong> are preserved
                    under their respective financial years in the timeline so original figures are
                    never lost.
                  </p>
                )}
                {conflictHistory.length > 0 && (
                  <p>
                    <strong>{conflictHistory.length} conflicting ID group(s)</strong> (
                    {conflictHistory.map((c) => c.filingId).join(', ')}) have every copy preserved
                    in <code>conflictHistory</code> for manual verification.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
