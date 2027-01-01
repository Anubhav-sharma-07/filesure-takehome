import {
  AlertTriangle,
  ChevronDown,
  FileDiff,
  MinusCircle,
  TrendingDown,
} from 'lucide-react';
import { formatInrCompact } from '../lib/buildStory.ts';
import { formatDisplayDate, formatIsoDatesInText, pluralize } from '../lib/displayFormat.ts';
import type { StoryEvent, StoryYear } from '../lib/types.ts';

interface TimelineProps {
  years: StoryYear[];
  allEvents?: StoryEvent[];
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
          Check unit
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

export function Timeline({ years, allEvents = [] }: TimelineProps) {
  const newestFirst = [...years].reverse();
  const placedEventIds = new Set(years.flatMap((y) => y.events.map((e) => e.id)));
  const otherEvents = allEvents.filter((e) => !placedEventIds.has(e.id));

  return (
    <section id="timeline" className="ed-chapter" aria-labelledby="timeline-heading">
      <div className="ed-chapter__header">
        <span className="brief-eyebrow">02 / Company timeline</span>
        <h2 id="timeline-heading" className="section-title">
          Year-by-year filing history
        </h2>
        <p className="section-subtitle">
          Newest financial year first (April to March). Major company events appear on one line
          under each year; open details for filing IDs and original figures.
        </p>
      </div>

      {otherEvents.length > 0 && (
        <div className="tl-subsequent-events" role="note" aria-label="Filing events outside reported accounts years">
          <p className="tl-subblock__label">
            Filing events outside reported accounts years (by filing date)
          </p>
          <ul className="tl-inline-events">
            {otherEvents.map((evt) => (
              <li
                key={evt.id}
                className={`tl-inline-event ${evt.isUnknownForm ? 'tl-inline-event--unknown' : ''}`}
              >
                <span className="tl-inline-event__date tabular-nums">
                  {formatDisplayDate(evt.filed)}
                </span>
                <span className="tl-inline-event__sep" aria-hidden="true">
                  ·
                </span>
                <span className="tl-inline-event__text">
                  <strong>{evt.title}</strong> — {formatIsoDatesInText(evt.description)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {newestFirst.length === 0 ? (
        <p className="section-subtitle">No accounts filings are available for a timeline yet.</p>
      ) : (
        <ol className="tl-spine">
          {newestFirst.map((year) => {
            const hasDetails =
              Boolean(year.provenance) ||
              year.supersededFilings.length > 0 ||
              year.events.length > 0 ||
              Boolean(year.unitAnomaly);
            const detailLabel =
              year.supersededFilings.length > 0
                ? `View filing details · ${pluralize(year.supersededFilings.length, 'earlier filing')}`
                : 'View filing details';

            return (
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
                          Loss
                        </span>
                      )}
                      {year.filed && (
                        <span className="tl-entry__date tabular-nums">
                          Filed {formatDisplayDate(year.filed)}
                        </span>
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
                            {year.profitInr !== null
                              ? formatInrCompact(year.isLoss ? Math.abs(year.profitInr) : year.profitInr)
                              : '—'}
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>

                  {year.status === 'missing' ? (
                    <p className="tl-entry__text">
                      No accounts for FY {year.financialYear} are in this file. Left as a gap (never
                      zero); this does not mean the company failed to file.
                    </p>
                  ) : (
                    <>
                      <p className="tl-entry__text">{year.sentence}</p>

                      {year.unitAnomaly && (
                        <div className="tl-anomaly-note" role="note">
                          <AlertTriangle size={14} aria-hidden="true" />
                          <p>
                            <strong>
                              {year.unitAnomaly.suggestedUnit
                                ? `If ${year.unitAnomaly.suggestedUnit} (unverified):`
                                : 'Needs review:'}
                            </strong>{' '}
                            {year.unitAnomaly.suggestedUnit &&
                            year.unitAnomaly.inferredRevenueInr !== null &&
                            year.unitAnomaly.inferredProfitInr !== null ? (
                              <>
                                Revenue would be{' '}
                                <strong className="tabular-nums">
                                  {formatInrCompact(year.unitAnomaly.inferredRevenueInr)}
                                </strong>{' '}
                                and profit{' '}
                                <strong className="tabular-nums">
                                  {formatInrCompact(year.unitAnomaly.inferredProfitInr)}
                                </strong>
                                . Reported figures remain unchanged.
                              </>
                            ) : (
                              year.unitAnomaly.evidence
                            )}
                          </p>
                        </div>
                      )}
                    </>
                  )}

                  {year.events.length > 0 && (
                    <ul className="tl-inline-events" aria-label={`Events in FY ${year.financialYear}`}>
                      {year.events.map((evt) => (
                        <li
                          key={evt.id}
                          className={`tl-inline-event ${evt.isUnknownForm ? 'tl-inline-event--unknown' : ''}`}
                        >
                          <span className="tl-inline-event__date tabular-nums">
                            {formatDisplayDate(evt.filed)}
                          </span>
                          <span className="tl-inline-event__sep" aria-hidden="true">
                            ·
                          </span>
                          <span className="tl-inline-event__text">
                            <strong>{evt.title}</strong> — {formatIsoDatesInText(evt.description)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {hasDetails && (
                    <details className="tl-disclosure">
                      <summary className="tl-disclosure__summary">
                        <span>{detailLabel}</span>
                        <ChevronDown size={15} aria-hidden="true" />
                      </summary>

                      <div className="tl-disclosure__body">
                        {year.provenance && (
                          <dl className="tl-prov-grid">
                            <div>
                              <dt>Revenue source</dt>
                              <dd className="tabular-nums">
                                <span className="filing-ref">{year.provenance.revenue.filingId}</span>{' '}
                                reported {year.provenance.revenue.rawValue}{' '}
                                {year.provenance.revenue.originalUnit} (₹
                                {year.provenance.revenue.normalizedValue.toLocaleString('en-IN')})
                              </dd>
                            </div>
                            <div>
                              <dt>Profit source</dt>
                              <dd className="tabular-nums">
                                <span className="filing-ref">{year.provenance.profit.filingId}</span>{' '}
                                reported {year.provenance.profit.rawValue}{' '}
                                {year.provenance.profit.originalUnit} (₹
                                {year.provenance.profit.normalizedValue.toLocaleString('en-IN')})
                              </dd>
                            </div>
                          </dl>
                        )}

                        {year.unitAnomaly && (
                          <p className="tl-entry__text">
                            <strong>Why we flagged this year:</strong> {year.unitAnomaly.evidence}
                          </p>
                        )}

                        {year.supersededFilings.length > 0 && (
                          <div className="tl-subblock">
                            <p className="tl-subblock__label">Earlier replaced filing</p>
                            <ul className="tl-events">
                              {year.supersededFilings.map((sup) => (
                                <li key={sup.filingId} className="tl-event">
                                  <div className="tl-event__head">
                                    <span className="filing-ref">{sup.filingId}</span>
                                    <span className="tl-event__meta tabular-nums">
                                      Filed {formatDisplayDate(sup.filed)}
                                      {sup.note ? ` · ${sup.note}` : ''}
                                    </span>
                                  </div>
                                  <p className="tl-event__desc tabular-nums">
                                    Earlier figures: {sup.rawRevenue} {sup.unit} revenue,{' '}
                                    {sup.rawProfit} {sup.unit} profit. Kept for history.
                                  </p>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {year.events.length > 0 && (
                          <div className="tl-subblock">
                            <p className="tl-subblock__label">Filing references</p>
                            <ul className="tl-events">
                              {year.events.map((evt) => (
                                <li
                                  key={`ref-${evt.id}`}
                                  className={`tl-event ${evt.isUnknownForm ? 'tl-event--unknown' : ''}`}
                                >
                                  <div className="tl-event__head">
                                    <strong className="tl-event__title">{evt.title}</strong>
                                    <span className="filing-ref">{evt.filingId}</span>
                                    <span className="tl-event__meta tabular-nums">
                                      {formatDisplayDate(evt.filed)} · {evt.form}
                                    </span>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </details>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
