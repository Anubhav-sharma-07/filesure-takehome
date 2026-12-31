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
    <section className="brief-meta-rail" aria-labelledby="overview-heading">
      <h2 id="overview-heading" className="sr-only">
        Company filing metadata
      </h2>
      <dl className="brief-meta-rail__grid">
        <div className="brief-meta-item">
          <dt className="brief-meta-item__label">Incorporated</dt>
          <dd className="brief-meta-item__value tabular-nums">
            <span>{incorporationEvent ? incorporationEvent.filed : 'Not in dataset'}</span>
            {incorporationEvent && (
              <span className="filing-ref">{incorporationEvent.filingId}</span>
            )}
          </dd>
        </div>

        <div className="brief-meta-item">
          <dt className="brief-meta-item__label">Accounts covered</dt>
          <dd className="brief-meta-item__value tabular-nums">
            <span>
              {story.summary.firstYear && story.summary.latestYear
                ? `FY ${story.summary.firstYear} – ${story.summary.latestYear}`
                : 'No accounts'}
            </span>
          </dd>
          <span className="brief-meta-item__sub">
            {story.summary.missingYearsCount === 0
              ? 'No gaps in range'
              : `${story.summary.missingYearsCount} missing year(s)`}
          </span>
        </div>

        <div className="brief-meta-item">
          <dt className="brief-meta-item__label">Filings reviewed</dt>
          <dd className="brief-meta-item__value tabular-nums">
            <span>{story.summary.totalFilingsRead} records</span>
          </dd>
          <span className="brief-meta-item__sub">
            {story.summary.issuesCount} note(s) · {story.summary.needsReviewCount} need review
          </span>
        </div>

        <div className="brief-meta-item">
          <dt className="brief-meta-item__label">Shareholders</dt>
          <dd className="brief-meta-item__value tabular-nums">
            <span>
              {latestWithShareholders ? latestWithShareholders.shareholders : 'Not reported'}
            </span>
            {latestWithShareholders?.shareholdersFilingId && (
              <span className="filing-ref">{latestWithShareholders.shareholdersFilingId}</span>
            )}
          </dd>
          {latestWithShareholders && (
            <span className="brief-meta-item__sub">
              FY {latestWithShareholders.financialYear} return
            </span>
          )}
        </div>
      </dl>
    </section>
  );
}
