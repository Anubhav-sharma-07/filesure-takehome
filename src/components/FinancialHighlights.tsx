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
    <section className="brief-metrics" aria-labelledby="highlights-heading">
      <h2 id="highlights-heading" className="sr-only">
        Key financial highlights
      </h2>
      <div className="brief-metrics__grid">
        <article className="brief-metric">
          <p className="brief-metric__label">Latest reported revenue</p>
          <p className="brief-metric__value tabular-nums">
            {summary.latestRevenueInr !== null ? formatInrCompact(summary.latestRevenueInr) : '—'}
          </p>
          <p className="brief-metric__meta">
            {latestYear ? (
              <>
                <span>FY {latestYear.financialYear} · Reported</span>
                {latestYear.filingIds[0] && (
                  <span className="filing-ref">{latestYear.filingIds[0]}</span>
                )}
              </>
            ) : (
              <span>No accounts reported</span>
            )}
          </p>
        </article>

        <article className="brief-metric">
          <p className="brief-metric__label">
            Latest reported {latestProfitIsLoss ? 'loss' : 'profit'}
          </p>
          <p
            className={`brief-metric__value tabular-nums ${latestProfitIsLoss ? 'brief-metric__value--loss' : ''}`}
          >
            {summary.latestProfitInr !== null ? formatInrCompact(summary.latestProfitInr) : '—'}
          </p>
          <p className="brief-metric__meta">
            {latestYear ? (
              <>
                <span>
                  FY {latestYear.financialYear} · {latestProfitIsLoss ? 'Loss' : 'Profit'} · Reported
                </span>
                {latestYear.filingIds[0] && (
                  <span className="filing-ref">{latestYear.filingIds[0]}</span>
                )}
              </>
            ) : (
              <span>No accounts reported</span>
            )}
          </p>
        </article>

        <article className="brief-metric">
          <p className="brief-metric__label">Loss-making years</p>
          <p className="brief-metric__value tabular-nums">{summary.lossYearsCount}</p>
          <p className="brief-metric__meta">
            {lossYears.length > 0 ? (
              <span>{lossYears.map((fy) => `FY ${fy}`).join(', ')}</span>
            ) : (
              <span>None in reported accounts</span>
            )}
          </p>
        </article>
      </div>
    </section>
  );
}
