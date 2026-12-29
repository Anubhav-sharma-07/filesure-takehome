import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import type { StoryIssue } from '../lib/types.ts';

interface DataQualityProps {
  issues: StoryIssue[];
}

function severityMeta(severity: StoryIssue['severity']) {
  switch (severity) {
    case 'error':
      return { className: 'badge badge--error', label: 'Skipped record', Icon: ShieldAlert };
    case 'warning':
      return { className: 'badge badge--warn', label: 'Review needed', Icon: AlertTriangle };
    default:
      return { className: 'badge badge--accent', label: 'Information', Icon: Info };
  }
}

export function DataQuality({ issues }: DataQualityProps) {
  return (
    <section className="section-card" aria-labelledby="quality-heading">
      <div className="section-header">
        <h2 id="quality-heading" className="section-title">
          Data quality &amp; how issues were handled
        </h2>
        <p className="section-subtitle">
          Every duplicate, revision, gap, chronology mismatch, and suspected unit issue found in
          the filings is listed below without hiding or silently altering source figures.
        </p>
      </div>

      {issues.length === 0 ? (
        <p className="section-subtitle">No data quality issues were found in these filings.</p>
      ) : (
        <ul className="issues-list">
          {issues.map((issue) => {
            const { className, label, Icon } = severityMeta(issue.severity);
            return (
              <li key={issue.id} className={`issue-card issue-card--${issue.severity}`}>
                <div className="issue-card__header">
                  <h3 className="issue-card__title">{issue.title}</h3>
                  <span className={className}>
                    <Icon size={12} aria-hidden="true" />
                    {label}
                  </span>
                </div>
                <p className="issue-card__detail">
                  <strong>What we found:</strong> {issue.whatWeFound}
                </p>
                <p className="issue-card__detail">
                  <strong>What we did:</strong> {issue.whatWeDid}
                </p>
                {issue.filingIds.length > 0 && (
                  <p className="issue-card__ids">
                    Source filing ID(s): {issue.filingIds.join(', ')}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
