import { AlertTriangle, TrendingDown, TrendingUp } from 'lucide-react';
import { formatInrCompact } from '../lib/buildStory.ts';
import type { StorySummary, StoryYear } from '../lib/types.ts';

interface FinancialHighlightsProps {
  summary: StorySummary;
  years: StoryYear[];
}

export function FinancialHighlights({ summary, years }: FinancialHighlightsProps) {
  const latestYear = years.find((y) => y.financialYear === summary.latestYear) ?? null;
  const latestProfitIsLoss = (summary.latestProfitInr ?? 0) < 0;
  const lossYears = years.filter((y) => y.isLoss).map((y) => y.financialYear);

  return (
    <section aria-labelledby="highlights-heading">
      <h2 id="highlights-heading" className="sr-only">
        Key financial highlights
      </h2>
      <div className="highlights-grid">
        <article className="kpi-card">
          <div className="kpi-card__top">
            <span className="kpi-card__label">Latest reported revenue</span>
            <span className="kpi-card__icon" aria-hidden="true">
              <TrendingUp size={15} />
            </span>
          </div>
          <div className="kpi-card__value tabular-nums">
            {summary.latestRevenueInr !== null ? formatInrCompact(summary.latestRevenueInr) : '—'}
          </div>
          <div className="kpi-card__meta">
            {latestYear ? (
              <>
                <span className="kpi-meta-strong">FY {latestYear.financialYear}</span>
                <span className="badge badge--neutral">Reported</span>
                {latestYear.filingIds[0] && (
                  <span className="kpi-filing-id">ID: {latestYear.filingIds[0]}</span>
                )}
              </>
            ) : (
              <span>No accounts reported</span>
            )}
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-card__top">
            <span className="kpi-card__label">
              Latest reported {latestProfitIsLoss ? 'loss' : 'profit'}
            </span>
            <span
              className={`kpi-card__icon ${latestProfitIsLoss ? 'kpi-card__icon--loss' : ''}`}
              aria-hidden="true"
            >
              {latestProfitIsLoss ? <TrendingDown size={15} /> : <TrendingUp size={15} />}
            </span>
          </div>
          <div
            className={`kpi-card__value tabular-nums ${latestProfitIsLoss ? 'kpi-card__value--loss' : ''}`}
          >
            {summary.latestProfitInr !== null ? formatInrCompact(summary.latestProfitInr) : '—'}
          </div>
          <div className="kpi-card__meta">
            {latestYear ? (
              <>
                <span className="kpi-meta-strong">FY {latestYear.financialYear}</span>
                <span className={latestProfitIsLoss ? 'badge badge--loss' : 'badge badge--neutral'}>
                  {latestProfitIsLoss ? 'Loss · Reported' : 'Reported'}
                </span>
              </>
            ) : (
              <span>No accounts reported</span>
            )}
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-card__top">
            <span className="kpi-card__label">Loss-making years</span>
            <span
              className={`kpi-card__icon ${summary.lossYearsCount > 0 ? 'kpi-card__icon--warn' : ''}`}
              aria-hidden="true"
            >
              <AlertTriangle size={15} />
            </span>
          </div>
          <div className="kpi-card__value tabular-nums">{summary.lossYearsCount}</div>
          <div className="kpi-card__meta">
            {lossYears.length > 0 ? (
              <span>{lossYears.map((fy) => `FY ${fy}`).join(', ')}</span>
            ) : (
              <span>None in reported accounts</span>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
