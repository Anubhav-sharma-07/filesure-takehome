import { AlertTriangle, ArrowDownRight } from 'lucide-react';
import { formatInrCompact } from '../lib/buildStory.ts';
import { pluralize } from '../lib/displayFormat.ts';
import type { StorySummary, StoryYear } from '../lib/types.ts';

interface FinancialHighlightsProps {
  summary: StorySummary;
  years: StoryYear[];
}

export function FinancialHighlights({ summary, years }: FinancialHighlightsProps) {
  const latestYear = years.find((y) => y.financialYear === summary.latestYear) ?? null;
  const latestProfitIsLoss = (summary.latestProfitInr ?? 0) < 0;
  const lossYears = years.filter((y) => y.isLoss).map((y) => y.financialYear);

  const splitToken = ' Data note: ';
  const splitIdx = summary.verdict.indexOf(splitToken);
  const dataNote = splitIdx === -1 ? null : summary.verdict.slice(splitIdx + splitToken.length);

  return (
    <div className="spruce-band-wrap" aria-labelledby="highlights-heading">
      <h2 id="highlights-heading" className="sr-only">
        Key financial highlights
      </h2>

      <div className="spruce-band">
        <article className="spruce-metric">
          <p className="spruce-metric__label">Latest reported revenue</p>
          <p className="spruce-metric__value tabular-nums">
            {summary.latestRevenueInr !== null ? formatInrCompact(summary.latestRevenueInr) : '—'}
          </p>
          <p className="spruce-metric__meta">
            {latestYear ? (
              <span className="spruce-metric__source">
                <span>FY {latestYear.financialYear} · Reported</span>
                {latestYear.filingIds[0] && (
                  <span className="spruce-ref">{latestYear.filingIds[0]}</span>
                )}
              </span>
            ) : (
              <span>No accounts reported</span>
            )}
          </p>
        </article>

        <article className="spruce-metric">
          <p className="spruce-metric__label">
            Latest reported {latestProfitIsLoss ? 'loss' : 'profit'}
          </p>
          <p className="spruce-metric__value tabular-nums">
            {summary.latestProfitInr !== null ? formatInrCompact(summary.latestProfitInr) : '—'}
          </p>
          <p className="spruce-metric__meta">
            {latestYear ? (
              <span className="spruce-metric__source">
                <span>FY {latestYear.financialYear} · Reported</span>
                {latestYear.filingIds[0] && (
                  <span className="spruce-ref">{latestYear.filingIds[0]}</span>
                )}
              </span>
            ) : (
              <span>No accounts reported</span>
            )}
          </p>
        </article>

        <article className="spruce-metric">
          <p className="spruce-metric__label">Loss-making years</p>
          <p className="spruce-metric__value tabular-nums">{summary.lossYearsCount}</p>
          <p className="spruce-metric__meta">
            {lossYears.length > 0 ? (
              <span>{lossYears.map((fy) => `FY ${fy}`).join(', ')}</span>
            ) : (
              <span>None in reported accounts</span>
            )}
          </p>
        </article>

        <article className="spruce-metric spruce-metric--review">
          <p className="spruce-metric__label">Flagged for review</p>
          <p className="spruce-metric__value tabular-nums">{summary.needsReviewCount}</p>
          <p className="spruce-metric__meta">
            <span className="spruce-metric__source">
              <span>
                {summary.issuesCount === 0
                  ? 'No data notes'
                  : `of ${pluralize(summary.issuesCount, 'note')}`}
              </span>
              {summary.issuesCount > 0 && (
                <a href="#data-quality" className="spruce-inline-link">
                  Review
                  <ArrowDownRight size={12} aria-hidden="true" />
                </a>
              )}
            </span>
          </p>
        </article>
      </div>

      {dataNote && (
        <div className="spruce-qualification" role="note">
          <AlertTriangle size={15} aria-hidden="true" />
          <p className="spruce-qualification__text">
            <strong>Qualification:</strong> {dataNote}
          </p>
          {summary.needsReviewCount > 0 && (
            <a href="#data-quality" className="spruce-qualification__link">
              View data problems
              <ArrowDownRight size={13} aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
