import type { StoryModel } from '../lib/types.ts';

interface CompanyOverviewProps {
  story: StoryModel;
}

export function CompanyOverview({ story }: CompanyOverviewProps) {
  const incorporationEvent = story.events.find((e) => e.form === 'Incorporation');
  const latestWithShareholders = [...story.years]
    .reverse()
    .find((y) => y.shareholders !== null);

  return (
    <section className="section-card" aria-labelledby="overview-heading">
      <div className="section-header">
        <h2 id="overview-heading" className="section-title">
          Company overview
        </h2>
        <p className="section-subtitle">
          Snapshot derived strictly from the official-style filing records provided.
        </p>
      </div>
      <dl className="overview-grid">
        <div className="overview-item">
          <dt className="overview-item__label">Incorporated</dt>
          <dd className="overview-item__value">
            {incorporationEvent ? incorporationEvent.filed : 'Not in dataset'}
          </dd>
          {incorporationEvent && (
            <span className="overview-item__hint">Filing ID: {incorporationEvent.filingId}</span>
          )}
        </div>
        <div className="overview-item">
          <dt className="overview-item__label">Accounts covered</dt>
          <dd className="overview-item__value">
            {story.summary.firstYear && story.summary.latestYear
              ? `FY ${story.summary.firstYear} – FY ${story.summary.latestYear}`
              : 'No accounts filings'}
          </dd>
          <span className="overview-item__hint">
            {story.summary.missingYearsCount === 0
              ? 'No gaps between reported years'
              : `${story.summary.missingYearsCount} missing year(s) in range`}
          </span>
        </div>
        <div className="overview-item">
          <dt className="overview-item__label">Records reviewed</dt>
          <dd className="overview-item__value tabular-nums">
            {story.summary.totalFilingsRead} filings read
          </dd>
          <span className="overview-item__hint">
            {story.summary.issuesCount} data note(s) · {story.summary.needsReviewCount} need review
          </span>
        </div>
        <div className="overview-item">
          <dt className="overview-item__label">Latest reported shareholders</dt>
          <dd className="overview-item__value tabular-nums">
            {latestWithShareholders ? latestWithShareholders.shareholders : 'Not reported'}
          </dd>
          {latestWithShareholders && (
            <span className="overview-item__hint">
              FY {latestWithShareholders.financialYear} ({latestWithShareholders.shareholdersFilingId})
            </span>
          )}
        </div>
      </dl>
    </section>
  );
}
