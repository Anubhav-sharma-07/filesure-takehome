import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ChevronDown, MinusCircle } from 'lucide-react';
import {
  buildChartData,
  computeNiceAxisTicks,
  formatAxisCrores,
  formatAxisLakhs,
} from '../lib/chartData.ts';
import type { ChartPoint } from '../lib/chartData.ts';
import { formatInrCompact } from '../lib/buildStory.ts';
import type { StoryYear } from '../lib/types.ts';

interface ChartSectionProps {
  years: StoryYear[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
  metric: 'revenue' | 'profit';
}

function formatTooltipYoY(label: string): string {
  if (/^(up |down |flat )/.test(label)) {
    return `vs prior year: ${label}`;
  }
  return label;
}

function ChartTooltip({ active, payload, metric }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  const rawInr = metric === 'revenue' ? point.revenueInr : point.profitInr;

  return (
    <div className="ed-tooltip" role="status">
      <div className="ed-tooltip__header">
        <span className="ed-tooltip__title">FY {point.financialYear}</span>
        {point.filingId && <span className="filing-ref">{point.filingId}</span>}
      </div>

      {point.isMissing ? (
        <div className="ed-tooltip__row">
          No accounts filing in dataset (missing gap, not zero).
        </div>
      ) : (
        <>
          <div className="ed-tooltip__row tabular-nums">
            <span className="ed-tooltip__key">
              {metric === 'revenue'
                ? 'Reported revenue'
                : point.isLoss
                  ? 'Reported loss'
                  : 'Reported profit'}
            </span>
            <strong className="ed-tooltip__val">
              {rawInr !== null ? formatInrCompact(rawInr) : '—'}
            </strong>
          </div>
          {rawInr !== null && (
            <div className="ed-tooltip__meta ed-tooltip__mono tabular-nums">
              ₹{rawInr.toLocaleString('en-IN')} (INR)
            </div>
          )}
          {(metric === 'revenue' ? point.yoyRevenueLabel : point.yoyProfitLabel) && (
            <div className="ed-tooltip__meta">
              {formatTooltipYoY(
                (metric === 'revenue' ? point.yoyRevenueLabel : point.yoyProfitLabel)!,
              )}
            </div>
          )}
        </>
      )}

      <div className="ed-tooltip__meta">{point.unitStatusLabel}</div>

      {point.isSuspectUnit && point.suggestedUnit && (
        <div className="ed-tooltip__warn">
          <span>Unverified hypothesis ({point.suggestedUnit}):</span>{' '}
          <strong className="tabular-nums">
            {metric === 'revenue' && point.inferredRevenueInr !== null
              ? formatInrCompact(point.inferredRevenueInr)
              : metric === 'profit' && point.inferredProfitInr !== null
                ? formatInrCompact(point.inferredProfitInr)
                : '—'}
          </strong>{' '}
          (not plotted; requires review)
        </div>
      )}
    </div>
  );
}

export function ChartSection({ years }: ChartSectionProps) {
  const data = buildChartData(years);
  const missingPoints = data.filter((d) => d.isMissing);
  const suspectPoints = data.filter((d) => d.isSuspectUnit);
  const dense = data.length > 12;
  const profitTicks = computeNiceAxisTicks(data.map((d) => d.profitLakhs));
  const profitDomain: [number, number] = [
    profitTicks[0] ?? 0,
    profitTicks[profitTicks.length - 1] ?? 0,
  ];

  return (
    <section id="charts" className="ed-chapter" aria-labelledby="charts-heading">
      <div className="ed-chapter__header">
        <span className="brief-eyebrow">01 / Financial trends</span>
        <h2 id="charts-heading" className="section-title">
          Revenue and profitability over time
        </h2>
        <p className="section-subtitle">
          Plotted on separate scales using reported figures only. Missing years remain blank gaps,
          and suspected unit inconsistencies are marked in amber rather than replaced.
        </p>
      </div>

      {data.length === 0 ? (
        <p className="section-subtitle">No accounts filings are available to plot yet.</p>
      ) : (
        <>
          <div className="ed-charts-grid">
            <article className="ed-chart-frame" role="region" aria-label="Annual reported revenue chart">
              <div className="ed-chart-frame__header">
                <h3 className="ed-chart-frame__title">Reported revenue</h3>
                <span className="ed-chart-frame__unit">₹ crore</span>
              </div>
              <div className="chart-canvas">
                <ResponsiveContainer width="100%" height={272}>
                  <BarChart
                    data={data}
                    margin={{ top: 16, right: 12, left: 0, bottom: dense ? 26 : 8 }}
                  >
                    <CartesianGrid stroke="#e8e5dd" strokeDasharray="2 3" vertical={false} />
                    {missingPoints.map((mp) => (
                      <ReferenceArea
                        key={`gap-rev-${mp.financialYear}`}
                        x1={mp.shortLabel}
                        x2={mp.shortLabel}
                        fill="#f3f1ec"
                        fillOpacity={0.9}
                        stroke="#cbc6ba"
                        strokeDasharray="3 3"
                        label={{
                          value: 'No filing',
                          position: 'insideTop',
                          fill: '#5d666c',
                          fontSize: 10,
                        }}
                      />
                    ))}
                    {suspectPoints.map((sp) => (
                      <ReferenceArea
                        key={`susp-rev-${sp.financialYear}`}
                        x1={sp.shortLabel}
                        x2={sp.shortLabel}
                        isFront={false}
                        fill="#fdf6e9"
                        fillOpacity={0.65}
                        stroke="#e5b96b"
                        strokeDasharray="3 3"
                        label={{
                          value: 'Unit?',
                          position: 'insideTop',
                          fill: '#8c4607',
                          fontSize: 10,
                        }}
                      />
                    ))}
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 11, fill: '#4a5358', fontFamily: 'Inter, sans-serif' }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbc6ba' }}
                      interval={dense ? 'preserveStartEnd' : 0}
                      angle={dense ? -45 : 0}
                      textAnchor={dense ? 'end' : 'middle'}
                    />
                    <YAxis
                      tickFormatter={formatAxisCrores}
                      tick={{ fontSize: 11, fill: '#5d666c', fontFamily: 'Inter, sans-serif' }}
                      tickLine={false}
                      axisLine={false}
                      width={62}
                    />
                    <ReferenceLine y={0} stroke="#4a5358" strokeWidth={1.2} />
                    <Tooltip
                      content={<ChartTooltip metric="revenue" />}
                      cursor={{ fill: 'rgba(13, 86, 105, 0.06)' }}
                    />
                    <Bar
                      dataKey="revenueCrores"
                      name="Reported revenue"
                      radius={[2, 2, 0, 0]}
                      isAnimationActive={false}
                      maxBarSize={40}
                    >
                      {data.map((entry) => (
                        <Cell
                          key={entry.financialYear}
                          fill={entry.isSuspectUnit ? '#b45309' : '#0d5669'}
                          stroke={entry.isSuspectUnit ? '#8c4607' : 'none'}
                          strokeWidth={entry.isSuspectUnit ? 1.5 : 0}
                          strokeDasharray={entry.isSuspectUnit ? '3 2' : undefined}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="ed-chart-legend" aria-hidden="true">
                <span className="legend-item">
                  <span className="legend-swatch ed-swatch--teal" />
                  Reported
                </span>
                {suspectPoints.length > 0 && (
                  <span className="legend-item">
                    <span className="legend-swatch ed-swatch--amber" />
                    Unit anomaly — review required
                  </span>
                )}
                {missingPoints.length > 0 && (
                  <span className="legend-item">
                    <span className="legend-swatch ed-swatch--gap" />
                    Missing year gap
                  </span>
                )}
              </div>
            </article>

            <article
              className="ed-chart-frame"
              role="region"
              aria-label="Annual reported profit and loss chart"
            >
              <div className="ed-chart-frame__header">
                <h3 className="ed-chart-frame__title">Reported profit &amp; loss</h3>
                <span className="ed-chart-frame__unit">₹ lakh</span>
              </div>
              <div className="chart-canvas">
                <ResponsiveContainer width="100%" height={272}>
                  <BarChart
                    data={data}
                    margin={{ top: 16, right: 12, left: 0, bottom: dense ? 26 : 8 }}
                  >
                    <CartesianGrid stroke="#e8e5dd" strokeDasharray="2 3" vertical={false} />
                    {missingPoints.map((mp) => (
                      <ReferenceArea
                        key={`gap-prof-${mp.financialYear}`}
                        x1={mp.shortLabel}
                        x2={mp.shortLabel}
                        fill="#f3f1ec"
                        fillOpacity={0.9}
                        stroke="#cbc6ba"
                        strokeDasharray="3 3"
                        label={{
                          value: 'No filing',
                          position: 'insideTop',
                          fill: '#5d666c',
                          fontSize: 10,
                        }}
                      />
                    ))}
                    {suspectPoints.map((sp) => (
                      <ReferenceArea
                        key={`susp-prof-${sp.financialYear}`}
                        x1={sp.shortLabel}
                        x2={sp.shortLabel}
                        isFront={false}
                        fill="#fdf6e9"
                        fillOpacity={0.65}
                        stroke="#e5b96b"
                        strokeDasharray="3 3"
                        label={{
                          value: 'Unit?',
                          position: 'insideTop',
                          fill: '#8c4607',
                          fontSize: 10,
                        }}
                      />
                    ))}
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 11, fill: '#4a5358', fontFamily: 'Inter, sans-serif' }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbc6ba' }}
                      interval={dense ? 'preserveStartEnd' : 0}
                      angle={dense ? -45 : 0}
                      textAnchor={dense ? 'end' : 'middle'}
                    />
                    <YAxis
                      ticks={profitTicks}
                      domain={profitDomain}
                      tickFormatter={formatAxisLakhs}
                      tick={{ fontSize: 11, fill: '#5d666c', fontFamily: 'Inter, sans-serif' }}
                      tickLine={false}
                      axisLine={false}
                      width={56}
                    />
                    <ReferenceLine y={0} stroke="#4a5358" strokeWidth={1.5} />
                    <Tooltip
                      content={<ChartTooltip metric="profit" />}
                      cursor={{ fill: 'rgba(13, 86, 105, 0.06)' }}
                    />
                    <Bar
                      dataKey="profitLakhs"
                      name="Reported profit/loss"
                      radius={[2, 2, 0, 0]}
                      isAnimationActive={false}
                      maxBarSize={40}
                    >
                      {data.map((entry) => (
                        <Cell
                          key={entry.financialYear}
                          fill={
                            entry.isSuspectUnit
                              ? '#b45309'
                              : entry.isLoss
                                ? '#992b2b'
                                : '#0d5669'
                          }
                          stroke={entry.isSuspectUnit ? '#8c4607' : 'none'}
                          strokeWidth={entry.isSuspectUnit ? 1.5 : 0}
                          strokeDasharray={entry.isSuspectUnit ? '3 2' : undefined}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="ed-chart-legend" aria-hidden="true">
                <span className="legend-item">
                  <span className="legend-swatch ed-swatch--teal" />
                  Profit (above zero)
                </span>
                <span className="legend-item">
                  <span className="legend-swatch ed-swatch--brick" />
                  Loss (below zero)
                </span>
                {suspectPoints.length > 0 && (
                  <span className="legend-item">
                    <span className="legend-swatch ed-swatch--amber" />
                    Unit anomaly — review required
                  </span>
                )}
              </div>
            </article>
          </div>

          {(missingPoints.length > 0 || suspectPoints.length > 0) && (
            <div className="ed-chart-notes" role="note">
              {missingPoints.map((mp) => (
                <div key={`note-miss-${mp.financialYear}`} className="ed-chart-note ed-chart-note--neutral">
                  <MinusCircle size={15} aria-hidden="true" />
                  <p>
                    <strong>Missing FY {mp.financialYear}:</strong> No accounts filing is available
                    in the supplied dataset. Displayed as a blank gap (never zero); this does not
                    imply non-compliance.
                  </p>
                </div>
              ))}

              {suspectPoints.map((sp) => (
                <div key={`note-susp-${sp.financialYear}`} className="ed-chart-note ed-chart-note--warn">
                  <AlertTriangle size={15} aria-hidden="true" />
                  <p>
                    <strong>Suspected unit issue in FY {sp.financialYear}</strong>{' '}
                    {sp.filingId && <span className="filing-ref">{sp.filingId}</span>}
                    <strong>:</strong> Charts plot the reported values (
                    <span className="tabular-nums">
                      {sp.revenueInr !== null ? formatInrCompact(sp.revenueInr) : '—'}
                    </span>{' '}
                    revenue,{' '}
                    <span className="tabular-nums">
                      {sp.profitInr !== null ? formatInrCompact(sp.profitInr) : '—'}
                    </span>{' '}
                    profit).
                    {sp.suggestedUnit &&
                      sp.inferredRevenueInr !== null &&
                      sp.inferredProfitInr !== null && (
                        <>
                          {' '}
                          An unverified <strong>{sp.suggestedUnit}</strong> alternative (
                          <span className="tabular-nums">
                            {formatInrCompact(sp.inferredRevenueInr)}
                          </span>{' '}
                          revenue,{' '}
                          <span className="tabular-nums">
                            {formatInrCompact(sp.inferredProfitInr)}
                          </span>{' '}
                          profit) aligns more closely with neighboring years, but the source unit
                          label has not been verified and requires human review.
                        </>
                      )}
                  </p>
                </div>
              ))}
            </div>
          )}

          <details className="disclosure ed-table-disclosure">
            <summary className="disclosure__summary">
              <span>View accessible financial table ({data.length} years)</span>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className="disclosure__body">
              <div className="table-scroll">
                <table className="ed-data-table">
                  <caption className="sr-only">
                    Annual reported revenue, profit or loss, status, unverified alternative if
                    flagged, and source filing IDs
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Financial year</th>
                      <th scope="col" className="col-num">
                        Reported revenue
                      </th>
                      <th scope="col" className="col-num">
                        Reported profit / loss
                      </th>
                      <th scope="col">Status</th>
                      {suspectPoints.length > 0 && (
                        <th scope="col">Unverified alternative</th>
                      )}
                      <th scope="col">Filing ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((row) => (
                      <tr
                        key={row.financialYear}
                        className={
                          row.isMissing
                            ? 'ed-row--missing'
                            : row.isSuspectUnit
                              ? 'ed-row--suspect'
                              : undefined
                        }
                      >
                        <th scope="row">FY {row.financialYear}</th>
                        <td className="col-num tabular-nums">
                          {row.isMissing || row.revenueInr === null
                            ? 'Unavailable'
                            : formatInrCompact(row.revenueInr)}
                        </td>
                        <td
                          className={`col-num tabular-nums ${row.isLoss ? 'ed-cell--loss' : ''}`}
                        >
                          {row.isMissing || row.profitInr === null
                            ? 'Unavailable'
                            : row.isLoss
                              ? `Loss: ${formatInrCompact(Math.abs(row.profitInr))}`
                              : formatInrCompact(row.profitInr)}
                        </td>
                        <td>{row.unitStatusLabel}</td>
                        {suspectPoints.length > 0 && (
                          <td className="tabular-nums">
                            {row.isSuspectUnit &&
                            row.suggestedUnit &&
                            row.inferredRevenueInr !== null &&
                            row.inferredProfitInr !== null
                              ? `${formatInrCompact(row.inferredRevenueInr)} / ${formatInrCompact(row.inferredProfitInr)} (${row.suggestedUnit}, unverified)`
                              : '—'}
                          </td>
                        )}
                        <td>
                          {row.filingId ? (
                            <span className="filing-ref">{row.filingId}</span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
