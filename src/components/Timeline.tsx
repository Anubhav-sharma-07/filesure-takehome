import {
  AlertTriangle,
  ChevronDown,
  FileDiff,
  MinusCircle,
  TrendingDown,
} from 'lucide-react';
import { formatInrCompact } from '../lib/buildStory.ts';
import type { StoryYear } from '../lib/types.ts';

interface TimelineProps {
  years: StoryYear[];
}

function renderStatusBadge(year: StoryYear) {
  switch (year.status) {
    case 'missing':
      return (
        <span className="badge badge--missing">
          <MinusCircle size={12} aria-hidden="true" />
          Missing accounts
        </span>
      );
    case 'suspected-unit-error':
      return (
        <span className="badge badge--warn">
          <AlertTriangle size={12} aria-hidden="true" />
          Suspected unit issue
        </span>
      );
    case 'revised':
      return (
        <span className="badge badge--accent">
          <FileDiff size={12} aria-hidden="true" />
          Revised filing used
        </span>
      );
    default:
      return <span className="badge badge--neutral">Reported</span>;
  }
}

export function Timeline({ years }: TimelineProps) {
  const newestFirst = [...years].reverse();

  return (
    <section className="section-card" aria-labelledby="timeline-heading">
      <div className="section-header">
        <h2 id="timeline-heading" className="section-title">
          Year-by-year timeline
        </h2>
        <p className="section-subtitle">
          Newest financial year first (Indian FY: April to March). Reported figures are always shown
          as the default; expand any year to see source filing IDs and events.
        </p>
      </div>

      {newestFirst.length === 0 ? (
        <p className="section-subtitle">No accounts filings are available for a timeline yet.</p>
      ) : (
        <ol className="timeline-list">
          {newestFirst.map((year) => {
            const cardClass =
              year.status === 'missing'
                ? 'year-card year-card--missing'
                : year.status === 'suspected-unit-error'
                  ? 'year-card year-card--suspect'
                  : 'year-card';

            return (
              <li key={year.financialYear} className={cardClass}>
                <div className="year-card__top">
                  <div className="year-card__heading">
                    <h3 className="year-card__fy">FY {year.financialYear}</h3>
                    {renderStatusBadge(year)}
                    {year.isLoss && (
                      <span className="badge badge--loss">
                        <TrendingDown size={12} aria-hidden="true" />
                        Loss year
                      </span>
                    )}
                  </div>
                  {year.filed && (
                    <span className="overview-item__hint">Filed {year.filed}</span>
                  )}
                </div>

                {year.status === 'missing' ? (
                  <p className="year-card__sentence">
                    No Accounts filing is present for FY {year.financialYear}. This year is left as
                    a gap — it is never treated as zero, and absence from this export does not prove
                    non-compliance.
                  </p>
                ) : (
                  <>
                    <div className="year-card__figures">
                      <div className="figure-box">
                        <span className="figure-box__label">Reported revenue</span>
                        <span className="figure-box__value tabular-nums">
                          {year.revenueInr !== null ? formatInrCompact(year.revenueInr) : '—'}
                        </span>
                        {year.yoy && (
                          <span className="figure-box__yoy">{year.yoy.revenueLabel}</span>
                        )}
                      </div>
                      <div className="figure-box">
                        <span className="figure-box__label">
                          Reported {year.isLoss ? 'loss' : 'profit'}
                        </span>
                        <span
                          className={`figure-box__value tabular-nums ${year.isLoss ? 'figure-box__value--loss' : ''}`}
                        >
                          {year.profitInr !== null ? formatInrCompact(year.profitInr) : '—'}
                        </span>
                        {year.yoy && (
                          <span className="figure-box__yoy">{year.yoy.profitLabel}</span>
                        )}
                      </div>
                    </div>

                    <p className="year-card__sentence">{year.sentence}</p>

                    {year.unitAnomaly && (
                      <div className="anomaly-box" role="note">
                        <div className="anomaly-box__title">
                          <AlertTriangle size={13} aria-hidden="true" />
                          Unverified hypothesis — requires human review
                        </div>
                        {year.unitAnomaly.suggestedUnit &&
                        year.unitAnomaly.inferredRevenueInr !== null &&
                        year.unitAnomaly.inferredProfitInr !== null ? (
                          <p>
                            If the unit were <strong>{year.unitAnomaly.suggestedUnit}</strong>{' '}
                            instead of <strong>{year.unitAnomaly.originalUnit}</strong>, revenue
                            would be{' '}
                            <strong className="tabular-nums">
                              {formatInrCompact(year.unitAnomaly.inferredRevenueInr)}
                            </strong>{' '}
                            and profit{' '}
                            <strong className="tabular-nums">
                              {formatInrCompact(year.unitAnomaly.inferredProfitInr)}
                            </strong>{' '}
                            (confidence: {year.unitAnomaly.confidence}). This is not verified.
                          </p>
                        ) : (
                          <p>{year.unitAnomaly.evidence}</p>
                        )}
                      </div>
                    )}
                  </>
                )}

                <details className="disclosure">
                  <summary className="disclosure__summary">
                    <span>
                      View source details &amp; events ({year.events.length})
                    </span>
                    <ChevronDown size={16} aria-hidden="true" />
                  </summary>
                  <div className="disclosure__body">
                    {year.provenance && (
                      <div className="provenance-grid">
                        <div className="provenance-row">
                          <span className="provenance-row__key">Revenue source</span>
                          <span className="provenance-row__val tabular-nums">
                            {year.provenance.revenue.filingId} · raw{' '}
                            {year.provenance.revenue.rawValue}{' '}
                            {year.provenance.revenue.originalUnit} ({year.provenance.revenue.valueType})
                          </span>
                        </div>
                        <div className="provenance-row">
                          <span className="provenance-row__key">Profit source</span>
                          <span className="provenance-row__val tabular-nums">
                            {year.provenance.profit.filingId} · raw{' '}
                            {year.provenance.profit.rawValue} {year.provenance.profit.originalUnit}{' '}
                            ({year.provenance.profit.valueType})
                          </span>
                        </div>
                      </div>
                    )}

                    {year.unitAnomaly && (
                      <p>
                        <strong>Why flagged:</strong> {year.unitAnomaly.evidence}
                      </p>
                    )}

                    {year.supersededFilings.length > 0 && (
                      <div>
                        <p>
                          <strong>Superseded earlier filing(s):</strong>
                        </p>
                        <ul className="events-list">
                          {year.supersededFilings.map((sup) => (
                            <li key={sup.filingId} className="event-item">
                              <span className="event-item__title">
                                {sup.filingId} (filed {sup.filed})
                              </span>
                              <span className="event-item__meta tabular-nums">
                                Earlier revenue {sup.rawRevenue} {sup.unit} · profit {sup.rawProfit}{' '}
                                {sup.unit}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {year.events.length > 0 ? (
                      <ul className="events-list">
                        {year.events.map((evt) => (
                          <li
                            key={evt.id}
                            className={`event-item ${evt.isUnknownForm ? 'event-item--unknown' : ''}`}
                          >
                            <span className="event-item__title">{evt.title}</span>
                            <span className="event-item__meta">
                              {evt.filed} · Filing ID: {evt.filingId} · Form: {evt.form}
                            </span>
                            <span>{evt.description}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>No filings were submitted within FY {year.financialYear} (April–March).</p>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
