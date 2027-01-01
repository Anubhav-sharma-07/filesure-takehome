import { formatDisplayDate, pluralize } from '../lib/displayFormat.ts';
import type { StoryModel } from '../lib/types.ts';

interface CompanyOverviewProps {
  story: StoryModel;
}

export function CompanyOverview({ story }: CompanyOverviewProps) {
  const incorporationEvent = story.events.find((e) => e.form === 'Incorporation');
  const latestWithShareholders = [...story.years]
    .reverse()
    .find((y) => y.shareholders !== null);

  const totalRead = story.summary.totalFilingsRead;
  const uniqueCount = new Set(story.events.map((e) => e.filingId)).size;
  const recordLabel =
    uniqueCount === totalRead
      ? pluralize(totalRead, 'record')
      : `${pluralize(totalRead, 'record')} · ${pluralize(uniqueCount, 'unique filing')}`;

  const needsReviewText =
    story.summary.needsReviewCount === 0
      ? 'none need review'
      : `${story.summary.needsReviewCount} need review`;

  return (
    <aside className="hero-rail" aria-labelledby="overview-heading">
      <h2 id="overview-heading" className="hero-rail__heading">
        At a glance
      </h2>
      <dl className="hero-rail__list">
        <div className="hero-rail__item">
          <dt className="hero-rail__label">Incorporated</dt>
          <dd className="hero-rail__value tabular-nums">
            <span>
              {incorporationEvent ? formatDisplayDate(incorporationEvent.filed) : 'Not in file'}
            </span>
            {incorporationEvent && (
              <span className="filing-ref">{incorporationEvent.filingId}</span>
            )}
          </dd>
        </div>

        <div className="hero-rail__item">
          <dt className="hero-rail__label">Accounts covered</dt>
          <dd className="hero-rail__value tabular-nums">
            {story.summary.firstYear && story.summary.latestYear ? (
              <span>
                <span style={{ whiteSpace: 'nowrap' }}>FY {story.summary.firstYear}</span>
                {' – '}
                <span style={{ whiteSpace: 'nowrap' }}>{story.summary.latestYear}</span>
              </span>
            ) : (
              <span>No accounts</span>
            )}
          </dd>
          <span className="hero-rail__sub">
            {story.summary.missingYearsCount === 0
              ? 'No gaps in range'
              : `${pluralize(story.summary.missingYearsCount, 'missing year')}`}
          </span>
        </div>

        <div className="hero-rail__item">
          <dt className="hero-rail__label">Filings reviewed</dt>
          <dd className="hero-rail__value tabular-nums">
            <span>{recordLabel}</span>
          </dd>
          <span className="hero-rail__sub">
            {pluralize(story.summary.issuesCount, 'note')} · {needsReviewText}
          </span>
        </div>

        <div className="hero-rail__item">
          <dt className="hero-rail__label">Shareholders</dt>
          <dd className="hero-rail__value tabular-nums">
            <span>
              {latestWithShareholders ? latestWithShareholders.shareholders : 'Not reported'}
            </span>
            {latestWithShareholders?.shareholdersFilingId && (
              <span className="filing-ref">{latestWithShareholders.shareholdersFilingId}</span>
            )}
          </dd>
          {latestWithShareholders && (
            <span className="hero-rail__sub">
              FY {latestWithShareholders.financialYear} annual return
            </span>
          )}
        </div>
      </dl>
    </aside>
  );
}
