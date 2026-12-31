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

function renderStatus(year: StoryYear) {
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
          Revised used
        </span>
      );
    default:
      return <span className="tl-status-quiet">Reported</span>;
  }
}

function markerClass(year: StoryYear): string {
  if (year.status === 'missing') return 'tl-marker tl-marker--missing';
  if (year.status === 'suspected-unit-error') return 'tl-marker tl-marker--warn';
  if (year.isLoss) return 'tl-marker tl-marker--loss';
  if (year.status === 'revised') return 'tl-marker tl-marker--revised';
  return 'tl-marker';
}

export function Timeline({ years }: TimelineProps) {
  const newestFirst = [...years].reverse();

  return (
    <section id="timeline" className="ed-chapter" aria-labelledby="timeline-heading">
      <div className="ed-chapter__header">
        <span className="brief-eyebrow">02 / Company timeline</span>
        <h2 id="timeline-heading" className="section-title">
          Year-by-year filing history
        </h2>
        <p className="section-subtitle">
          Newest financial year first (Indian FY: April to March). Reported figures are shown as the
          default; expand any year to inspect source filing IDs, provenance, superseded filings, and
          events.
        </p>
      </div>

      {newestFirst.length === 0 ? (
        <p className="section-subtitle">No accounts filings are available for a timeline yet.</p>
      ) : (
        <ol className="tl-spine">
          {newestFirst.map((year) => (
            <li
              key={year.financialYear}
              className={`tl-entry ${year.status === 'missing' ? 'tl-entry--missing' : ''} ${year.status === 'suspected-unit-error' ? 'tl-entry--suspect' : ''}`}
            >
              <span className={markerClass(year)} aria-hidden="true" />

              <div className="tl-entry__body">
                <div className="tl-entry__head">
                  <div className="tl-entry__title-group">
                    <h3 className="tl-entry__fy">FY {year.financialYear}</h3>
                    {renderStatus(year)}
                    {year.isLoss && (
                      <span className="badge badge--loss">
                        <TrendingDown size={12} aria-hidden="true" />
                        Loss year
                      </span>
                    )}
                    {year.filingIds[0] && (
                      <span className="filing-ref">{year.filingIds[0]}</span>
                    )}
                    {year.filed && (
                      <span className="tl-entry__date tabular-nums">Filed {year.filed}</span>
                    )}
                  </div>

                  {year.status !== 'missing' && (
                    <div className="tl-entry__metrics">
                      <span className="tl-metric">
                        <span className="tl-metric__label">Rev</span>
                        <strong className="tabular-nums">
                          {year.revenueInr !== null ? formatInrCompact(year.revenueInr) : '—'}
                        </strong>
                      </span>
                      <span className="tl-metric">
                        <span className="tl-metric__label">
                          {year.isLoss ? 'Loss' : 'Profit'}
                        </span>
                        <strong
                          className={`tabular-nums ${year.isLoss ? 'ed-cell--loss' : ''}`}
                        >
                          {year.profitInr !== null ? formatInrCompact(year.profitInr) : '—'}
                        </strong>
                      </span>
                    </div>
                  )}
                </div>

                {year.status === 'missing' ? (
                  <p className="tl-entry__text">
                    No Accounts filing is present in the supplied dataset for FY{' '}
                    {year.financialYear}. Left as a gap (never zero); absence from this export does
                    not prove non-compliance.
                  </p>
                ) : (
                  <>
                    <p className="tl-entry__text">{year.sentence}</p>

                    {year.unitAnomaly && (
                      <div className="tl-anomaly-note" role="note">
                        <AlertTriangle size={14} aria-hidden="true" />
                        <p>
                          <strong>Unverified hypothesis — requires human review:</strong>{' '}
                          {year.unitAnomaly.suggestedUnit &&
                          year.unitAnomaly.inferredRevenueInr !== null &&
                          year.unitAnomaly.inferredProfitInr !== null ? (
                            <>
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
                              (confidence: {year.unitAnomaly.confidence}). Reported values remain
                              unchanged.
                            </>
                          ) : (
                            year.unitAnomaly.evidence
                          )}
                        </p>
                      </div>
                    )}
                  </>
                )}

                <details className="tl-disclosure">
                  <summary className="tl-disclosure__summary">
                    <span>
                      Inspect evidence &amp; events ({year.events.length})
                      {year.supersededFilings.length > 0
                        ? ` · ${year.supersededFilings.length} superseded`
                        : ''}
                    </span>
                    <ChevronDown size={15} aria-hidden="true" />
                  </summary>

                  <div className="tl-disclosure__body">
                    {year.provenance && (
                      <dl className="tl-prov-grid">
                        <div>
                          <dt>Revenue source</dt>
                          <dd className="tabular-nums">
                            <span className="filing-ref">{year.provenance.revenue.filingId}</span>{' '}
                            raw {year.provenance.revenue.rawValue}{' '}
                            {year.provenance.revenue.originalUnit} → ₹
                            {year.provenance.revenue.normalizedValue.toLocaleString('en-IN')} (
                            {year.provenance.revenue.valueType})
                          </dd>
                        </div>
                        <div>
                          <dt>Profit source</dt>
                          <dd className="tabular-nums">
                            <span className="filing-ref">{year.provenance.profit.filingId}</span>{' '}
                            raw {year.provenance.profit.rawValue}{' '}
                            {year.provenance.profit.originalUnit} → ₹
                            {year.provenance.profit.normalizedValue.toLocaleString('en-IN')} (
                            {year.provenance.profit.valueType})
                          </dd>
                        </div>
                      </dl>
                    )}

                    {year.unitAnomaly && (
                      <p className="tl-entry__text">
                        <strong>Anomaly evidence:</strong> {year.unitAnomaly.evidence}
                      </p>
                    )}

                    {year.supersededFilings.length > 0 && (
                      <div className="tl-subblock">
                        <p className="tl-subblock__label">Superseded earlier filing(s)</p>
                        <ul className="tl-events">
                          {year.supersededFilings.map((sup) => (
                            <li key={sup.filingId} className="tl-event">
                              <div className="tl-event__head">
                                <span className="filing-ref">{sup.filingId}</span>
                                <span className="tl-event__meta tabular-nums">
                                  Filed {sup.filed}
                                  {sup.note ? ` · ${sup.note}` : ''}
                                </span>
                              </div>
                              <p className="tl-event__desc tabular-nums">
                                Earlier reported: {sup.rawRevenue} {sup.unit} revenue,{' '}
                                {sup.rawProfit} {sup.unit} profit (replaced by{' '}
                                {year.filingIds[0] ?? 'later filing'}, preserved for audit).
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="tl-subblock">
                      <p className="tl-subblock__label">
                        Filings &amp; events in FY {year.financialYear} (April–March)
                      </p>
                      {year.events.length > 0 ? (
                        <ul className="tl-events">
                          {year.events.map((evt) => (
                            <li
                              key={evt.id}
                              className={`tl-event ${evt.isUnknownForm ? 'tl-event--unknown' : ''}`}
                            >
                              <div className="tl-event__head">
                                <strong className="tl-event__title">{evt.title}</strong>
                                <span className="filing-ref">{evt.filingId}</span>
                                <span className="tl-event__meta tabular-nums">
                                  {evt.filed} · {evt.form}
                                </span>
                              </div>
                              <p className="tl-event__desc">{evt.description}</p>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="tl-event__desc">
                          No filings were submitted during FY {year.financialYear}.
                        </p>
                      )}
                    </div>
                  </div>
                </details>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
