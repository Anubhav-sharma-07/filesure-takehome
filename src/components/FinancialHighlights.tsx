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
          <div className="kpi-card__label">
            <TrendingUp size={16} aria-hidden="true" />
            Latest reported revenue
          </div>
          <div className="kpi-card__value tabular-nums">
            {summary.latestRevenueInr !== null ? formatInrCompact(summary.latestRevenueInr) : '—'}
          </div>
          <div className="kpi-card__meta">
            {latestYear ? (
              <>
                <span>FY {latestYear.financialYear}</span>
                <span className="badge badge--neutral">Reported</span>
                {latestYear.filingIds[0] && <span>ID: {latestYear.filingIds[0]}</span>}
              </>
            ) : (
              <span>No accounts reported</span>
            )}
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-card__label">
            {latestProfitIsLoss ? (
              <TrendingDown size={16} aria-hidden="true" />
            ) : (
              <TrendingUp size={16} aria-hidden="true" />
            )}
            Latest reported {latestProfitIsLoss ? 'loss' : 'profit'}
          </div>
          <div
            className={`kpi-card__value tabular-nums ${latestProfitIsLoss ? 'kpi-card__value--loss' : ''}`}
          >
            {summary.latestProfitInr !== null ? formatInrCompact(summary.latestProfitInr) : '—'}
          </div>
          <div className="kpi-card__meta">
            {latestYear ? (
              <>
                <span>FY {latestYear.financialYear}</span>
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
          <div className="kpi-card__label">
            <AlertTriangle size={16} aria-hidden="true" />
            Loss-making years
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
