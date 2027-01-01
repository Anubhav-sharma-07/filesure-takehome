import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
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

type YearFilter = 'all' | 'flagged';
type EventFilter = 'all' | 'accounts' | 'corporate';

function formatYearHeading(fy: string): string {
  // "2024-25" -> "2024–25"
  return fy.replace('-', '–');
}

function renderStatus(year: StoryYear) {
  switch (year.status) {
    case 'missing':
      return (
        <span className="tl-status tl-status--missing">
          <MinusCircle size={12} aria-hidden="true" />
          Missing accounts
        </span>
      );
    case 'suspected-unit-error':
      return (
        <span className="tl-status tl-status--warn">
          <AlertTriangle size={12} aria-hidden="true" />
          Check unit
        </span>
      );
    case 'revised':
      return (
        <span className="tl-status tl-status--revised">
          <FileDiff size={12} aria-hidden="true" />
          Revised used
        </span>
      );
    default:
      return <span className="tl-status tl-status--quiet">Reported</span>;
  }
}

function isAccountsOrReturn(evt: StoryEvent): boolean {
  return evt.form === 'Accounts' || evt.form === 'Annual return';
}

function eventCategoryLabel(evt: StoryEvent): string {
  if (evt.isUnknownForm) return 'Unrecognised';
  return evt.form;
}

export function Timeline({ years, allEvents = [] }: TimelineProps) {
  const [yearFilter, setYearFilter] = useState<YearFilter>('all');
  const [eventFilter, setEventFilter] = useState<EventFilter>('all');

  const newestFirstYears = useMemo(() => [...years].reverse(), [years]);
  const flaggedCount = useMemo(
    () =>
      years.filter(
        (y) =>
          y.status === 'missing' ||
          y.status === 'suspected-unit-error' ||
          y.status === 'revised' ||
          y.isLoss,
      ).length,
    [years],
  );

  const visibleYears = useMemo(() => {
    if (yearFilter === 'flagged') {
      return newestFirstYears.filter(
        (y) =>
          y.status === 'missing' ||
          y.status === 'suspected-unit-error' ||
          y.status === 'revised' ||
          y.isLoss,
      );
    }
    return newestFirstYears;
  }, [newestFirstYears, yearFilter]);

  // Build deduplicated event log sorted strictly by actual filing date (newest first)
  const datedEvents = useMemo(() => {
    const source = allEvents.length > 0 ? allEvents : years.flatMap((y) => y.events);
    const seen = new Set<string>();
    const unique: StoryEvent[] = [];
    for (const evt of source) {
      if (seen.has(evt.id)) continue;
      seen.add(evt.id);
      unique.push(evt);
    }
    return unique.sort((a, b) => {
      if (b.filed !== a.filed) return b.filed.localeCompare(a.filed);
      return b.filingId.localeCompare(a.filingId);
    });
  }, [allEvents, years]);

  const accountsEventsCount = useMemo(
    () => datedEvents.filter(isAccountsOrReturn).length,
    [datedEvents],
  );
  const corporateEventsCount = datedEvents.length - accountsEventsCount;

  const visibleEvents = useMemo(() => {
    if (eventFilter === 'accounts') return datedEvents.filter(isAccountsOrReturn);
    if (eventFilter === 'corporate') return datedEvents.filter((e) => !isAccountsOrReturn(e));
    return datedEvents;
  }, [datedEvents, eventFilter]);

  return (
    <section id="timeline" className="ed-chapter" aria-labelledby="timeline-heading">
      <div className="ed-chapter__header">
        <span className="brief-eyebrow">02 / Company chronology</span>
        <h2 id="timeline-heading" className="section-title">
          Financial years and filing history
        </h2>
        <p className="section-subtitle">
          Accounts financial years and filing dates are shown separately below so a later filing
          date is never mistaken for a different accounting period.
        </p>

        {(newestFirstYears.length > 0 || datedEvents.length > 0) && (
          <nav className="chron-jumps" aria-label="Chronology tracks">
            {newestFirstYears.length > 0 && (
              <a href="#accounts-chronology" className="chron-jump">
                <span>A · Financial years</span>
                <span className="chron-jump__count tabular-nums">{newestFirstYears.length}</span>
              </a>
            )}
            {datedEvents.length > 0 && (
              <a href="#filing-events" className="chron-jump">
                <span>B · Filing &amp; corporate events</span>
                <span className="chron-jump__count tabular-nums">{datedEvents.length}</span>
              </a>
            )}
          </nav>
        )}
      </div>

      {/* TRACK A — Annual Accounts by Financial Year */}
      <div id="accounts-chronology" className="chron-track">
        <div className="chron-track__head">
          <div className="chron-track__titles">
            <h3 className="chron-track__title">
              <span className="chron-track__letter">A</span>
              Annual accounts by financial year
            </h3>
            <p className="chron-track__desc">
              Newest Indian financial year first (April–March). Filing dates shown under each year
              indicate when that year&apos;s accounts were filed.
            </p>
          </div>

          {flaggedCount > 0 && (
            <div className="chron-filter" role="group" aria-label="Filter financial years">
              <button
                type="button"
                aria-pressed={yearFilter === 'all'}
                className={`chron-filter__btn ${yearFilter === 'all' ? 'chron-filter__btn--active' : ''}`}
                onClick={() => setYearFilter('all')}
              >
                All ({newestFirstYears.length})
              </button>
              <button
                type="button"
                aria-pressed={yearFilter === 'flagged'}
                className={`chron-filter__btn ${yearFilter === 'flagged' ? 'chron-filter__btn--active' : ''}`}
                onClick={() => setYearFilter('flagged')}
              >
                Notable ({flaggedCount})
              </button>
            </div>
          )}
        </div>

        {visibleYears.length === 0 ? (
          <p className="section-subtitle">No accounts filings match this view.</p>
        ) : (
          <ol className="chron-years">
            {visibleYears.map((year) => {
              const hasDetails =
                Boolean(year.provenance) ||
                year.supersededFilings.length > 0 ||
                Boolean(year.unitAnomaly);
              const detailLabel =
                year.supersededFilings.length > 0
                  ? `Evidence & ${pluralize(year.supersededFilings.length, 'earlier filing')}`
                  : 'Source figures & provenance';
              const isFlaggedForAudit =
                year.status === 'missing' ||
                year.status === 'suspected-unit-error' ||
                year.status === 'revised';

              return (
                <li
                  key={year.financialYear}
                  id={`fy-${year.financialYear}`}
                  className={`chron-year-row ${year.status === 'missing' ? 'chron-year-row--missing' : ''} ${year.status === 'suspected-unit-error' ? 'chron-year-row--suspect' : ''} ${year.isLoss ? 'chron-year-row--loss' : ''}`}
                >
                  <div className="chron-year-col">
                    <div className="chron-fy-lockup">
                      <span className="chron-fy-prefix">FY</span>
                      <span className="chron-fy-num tabular-nums">
                        {formatYearHeading(year.financialYear)}
                      </span>
                    </div>
                    <div className="chron-year-meta">
                      {renderStatus(year)}
                      {year.isLoss && (
                        <span className="tl-status tl-status--loss">
                          <TrendingDown size={12} aria-hidden="true" />
                          Loss year
                        </span>
                      )}
                    </div>
                    {year.filed && (
                      <p className="chron-filed tabular-nums">
                        Accounts filed {formatDisplayDate(year.filed)}
                      </p>
                    )}
                  </div>

                  <div className="chron-detail-col">
                    {year.status !== 'missing' && (
                      <dl className="chron-metrics" aria-label={`FY ${year.financialYear} figures`}>
                        <div className="chron-metric">
                          <dt>Revenue</dt>
                          <dd className="tabular-nums">
                            {year.revenueInr !== null ? formatInrCompact(year.revenueInr) : '—'}
                          </dd>
                        </div>
                        <div className="chron-metric">
                          <dt>{year.isLoss ? 'Loss' : 'Profit'}</dt>
                          <dd className={`tabular-nums ${year.isLoss ? 'ed-cell--loss' : ''}`}>
                            {year.profitInr !== null
                              ? formatInrCompact(
                                  year.isLoss ? Math.abs(year.profitInr) : year.profitInr,
                                )
                              : '—'}
                          </dd>
                        </div>
                        {year.filingIds[0] && (
                          <div className="chron-metric chron-metric--ref">
                            <dt>Filing</dt>
                            <dd>
                              <span className="filing-ref">{year.filingIds[0]}</span>
                            </dd>
                          </div>
                        )}
                      </dl>
                    )}

                    {year.status === 'missing' ? (
                      <p className="chron-prose">
                        No accounts for FY {year.financialYear} appear in this file. Shown as a
                        genuine gap (never zero); this does not prove the company failed to file.
                      </p>
                    ) : (
                      <>
                        <p className="chron-prose">{year.sentence}</p>

                        {year.unitAnomaly && (
                          <div className="chron-anomaly-bar" role="note">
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
                                  . Reported figures remain unchanged pending human review.
                                </>
                              ) : (
                                year.unitAnomaly.evidence
                              )}
                            </p>
                          </div>
                        )}
                      </>
                    )}

                    <div className="chron-actions">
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
                                    <span className="filing-ref">
                                      {year.provenance.revenue.filingId}
                                    </span>{' '}
                                    reported {year.provenance.revenue.rawValue}{' '}
                                    {year.provenance.revenue.originalUnit} (₹
                                    {year.provenance.revenue.normalizedValue.toLocaleString(
                                      'en-IN',
                                    )}
                                    )
                                  </dd>
                                </div>
                                <div>
                                  <dt>Profit source</dt>
                                  <dd className="tabular-nums">
                                    <span className="filing-ref">
                                      {year.provenance.profit.filingId}
                                    </span>{' '}
                                    reported {year.provenance.profit.rawValue}{' '}
                                    {year.provenance.profit.originalUnit} (₹
                                    {year.provenance.profit.normalizedValue.toLocaleString('en-IN')}
                                    )
                                  </dd>
                                </div>
                              </dl>
                            )}

                            {year.unitAnomaly && (
                              <p className="chron-prose">
                                <strong>Why flagged for review:</strong> {year.unitAnomaly.evidence}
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
                                        {sup.rawProfit} {sup.unit} profit. Replaced by a later
                                        filing and preserved for history.
                                      </p>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        </details>
                      )}

                      {isFlaggedForAudit && (
                        <a href="#data-quality" className="chron-audit-link">
                          See Data problems
                          <ArrowDownRight size={13} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {/* TRACK B — Filing & Corporate Events by Actual Filing Date */}
      {datedEvents.length > 0 && (
        <div id="filing-events" className="chron-track chron-track--events">
          <div className="chron-track__head">
            <div className="chron-track__titles">
              <h3 className="chron-track__title">
                <span className="chron-track__letter chron-track__letter--events">B</span>
                Filing &amp; corporate events by filing date
              </h3>
              <p className="chron-track__desc">
                Ordered strictly by actual filing date (newest first). A filing submitted after a
                financial year ends stays on its filing date without creating a new accounts-year
                row.
              </p>
            </div>

            <div className="chron-filter" role="group" aria-label="Filter filing events">
              <button
                type="button"
                aria-pressed={eventFilter === 'all'}
                className={`chron-filter__btn ${eventFilter === 'all' ? 'chron-filter__btn--active' : ''}`}
                onClick={() => setEventFilter('all')}
              >
                All ({datedEvents.length})
              </button>
              <button
                type="button"
                aria-pressed={eventFilter === 'corporate'}
                className={`chron-filter__btn ${eventFilter === 'corporate' ? 'chron-filter__btn--active' : ''}`}
                onClick={() => setEventFilter('corporate')}
              >
                Corporate ({corporateEventsCount})
              </button>
              <button
                type="button"
                aria-pressed={eventFilter === 'accounts'}
                className={`chron-filter__btn ${eventFilter === 'accounts' ? 'chron-filter__btn--active' : ''}`}
                onClick={() => setEventFilter('accounts')}
              >
                Accounts ({accountsEventsCount})
              </button>
            </div>
          </div>

          <ol className="event-ledger">
            {visibleEvents.map((evt) => (
              <li
                key={evt.id}
                className={`event-row ${evt.isUnknownForm ? 'event-row--unknown' : ''}`}
              >
                <span className="event-row__date tabular-nums">
                  {formatDisplayDate(evt.filed)}
                </span>

                <div className="event-row__body">
                  <div className="event-row__head">
                    <span
                      className={`event-row__cat ${evt.isUnknownForm ? 'event-row__cat--warn' : ''}`}
                    >
                      {eventCategoryLabel(evt)}
                    </span>
                    <span className="event-row__title">{evt.title}</span>
                  </div>
                  <p className="event-row__desc">{formatIsoDatesInText(evt.description)}</p>
                </div>

                <div className="event-row__ref">
                  <span className="filing-ref">{evt.filingId}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
