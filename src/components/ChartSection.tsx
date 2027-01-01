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

function formatSimpleYoY(point: ChartPoint, metric: 'revenue' | 'profit'): string {
  const raw = metric === 'revenue' ? point.yoyRevenueLabel : point.yoyProfitLabel;
  if (!raw) return 'Not comparable';
  if (/^(up |down |flat )/.test(raw)) return `vs prior year: ${raw}`;
  if (/unavailable/i.test(raw)) return 'Not comparable';
  return raw;
}

function ChartTooltip({ active, payload, metric }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  const rawInr = metric === 'revenue' ? point.revenueInr : point.profitInr;
  const altInr = metric === 'revenue' ? point.inferredRevenueInr : point.inferredProfitInr;

  return (
    <div className="ed-tooltip" role="status">
      <div className="ed-tooltip__header">
        <span className="ed-tooltip__title">FY {point.financialYear}</span>
      </div>

      {point.isMissing ? (
        <div className="ed-tooltip__row">No accounts in this file</div>
      ) : (
        <>
          <div className="ed-tooltip__row tabular-nums">
            <span className="ed-tooltip__key">
              {metric === 'revenue' ? 'Reported' : point.isLoss ? 'Reported loss' : 'Reported profit'}
            </span>
            <strong className="ed-tooltip__val">
              {rawInr !== null ? formatInrCompact(rawInr) : '—'}
            </strong>
          </div>
          <div className="ed-tooltip__meta">{formatSimpleYoY(point, metric)}</div>
        </>
      )}

      {point.isSuspectUnit && point.suggestedUnit && altInr !== null && (
        <div className="ed-tooltip__warn">
          If {point.suggestedUnit} (unverified):{' '}
          <strong className="tabular-nums">{formatInrCompact(altInr)}</strong>
        </div>
      )}
    </div>
  );
}

export function ChartSection({ years }: ChartSectionProps) {
  const data = buildChartData(years);
  const missingPoints = data.filter((d) => d.isMissing);
  const suspectPoints = data.filter((d) => d.isSuspectUnit);
  const hasAlternative = suspectPoints.some(
    (s) => s.suggestedUnit && (s.inferredRevenueCrores !== null || s.inferredProfitLakhs !== null),
  );
  const altUnit = suspectPoints.find((s) => s.suggestedUnit)?.suggestedUnit ?? 'crores';
  const altLegendLabel = `If ${altUnit} (unverified)`;
  const dense = data.length > 12;

  const profitTicks = computeNiceAxisTicks([
    ...data.map((d) => d.profitLakhs),
    ...data.map((d) => d.inferredProfitLakhs),
  ]);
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
          Solid bars show reported figures on separate scales. Missing years remain blank gaps, and
          any suspected unit error shows a separate hatched outline for comparison.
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
                    barGap={-32}
                  >
                    <defs>
                      <pattern
                        id="hatch-rev-unverified"
                        width="6"
                        height="6"
                        patternTransform="rotate(45 0 0)"
                        patternUnits="userSpaceOnUse"
                      >
                        <line x1="0" y1="0" x2="0" y2="6" stroke="#8c4607" strokeWidth="1.4" strokeOpacity="0.45" />
                      </pattern>
                    </defs>
                    <CartesianGrid stroke="#e8e5dd" strokeDasharray="2 3" vertical={false} />
                    {missingPoints.map((mp) => (
                      <ReferenceArea
                        key={`gap-rev-${mp.financialYear}`}
                        x1={mp.shortLabel}
                        x2={mp.shortLabel}
                        isFront={false}
                        fill="#f3f1ec"
                        fillOpacity={0.9}
                        stroke="#cbc6ba"
                        strokeDasharray="3 3"
                        label={{
                          value: 'No accounts',
                          position: 'insideTop',
                          fill: '#5b6d6a',
                          fontSize: 10,
                        }}
                      />
                    ))}
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 11, fill: '#485b58', fontFamily: 'Inter, sans-serif' }}
                      tickLine={false}
                      axisLine={{ stroke: '#c2bdb2' }}
                      interval={dense ? 'preserveStartEnd' : 0}
                      angle={dense ? -45 : 0}
                      textAnchor={dense ? 'end' : 'middle'}
                    />
                    <YAxis
                      tickFormatter={formatAxisCrores}
                      tick={{ fontSize: 11, fill: '#5b6d6a', fontFamily: 'Inter, sans-serif' }}
                      tickLine={false}
                      axisLine={false}
                      width={62}
                    />
                    <ReferenceLine y={0} stroke="#485b58" strokeWidth={1.2} />
                    <Tooltip
                      content={<ChartTooltip metric="revenue" />}
                      cursor={{ fill: 'rgba(13, 86, 105, 0.06)' }}
                    />
                    {hasAlternative && (
                      <Bar
                        dataKey="inferredRevenueCrores"
                        name={altLegendLabel}
                        fill="url(#hatch-rev-unverified)"
                        stroke="#8c4607"
                        strokeWidth={1.5}
                        strokeDasharray="4 3"
                        radius={[2, 2, 0, 0]}
                        isAnimationActive={false}
                        barSize={32}
                      />
                    )}
                    <Bar
                      dataKey="revenueCrores"
                      name="Reported revenue"
                      radius={[2, 2, 0, 0]}
                      isAnimationActive={false}
                      barSize={32}
                    >
                      {data.map((entry) => (
                        <Cell
                          key={entry.financialYear}
                          fill={entry.isSuspectUnit ? '#d5a14a' : '#0d5669'}
                          stroke={entry.isSuspectUnit ? '#7d4c08' : 'none'}
                          strokeWidth={entry.isSuspectUnit ? 1.5 : 0}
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
                {hasAlternative && (
                  <span className="legend-item">
                    <span className="legend-swatch ed-swatch--hatch" />
                    {altLegendLabel}
                  </span>
                )}
                {missingPoints.length > 0 && (
                  <span className="legend-item">
                    <span className="legend-swatch ed-swatch--gap" />
                    No accounts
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
                    barGap={-32}
                  >
                    <defs>
                      <pattern
                        id="hatch-prof-unverified"
                        width="6"
                        height="6"
                        patternTransform="rotate(45 0 0)"
                        patternUnits="userSpaceOnUse"
                      >
                        <line x1="0" y1="0" x2="0" y2="6" stroke="#8c4607" strokeWidth="1.4" strokeOpacity="0.45" />
                      </pattern>
                    </defs>
                    <CartesianGrid stroke="#e8e5dd" strokeDasharray="2 3" vertical={false} />
                    {missingPoints.map((mp) => (
                      <ReferenceArea
                        key={`gap-prof-${mp.financialYear}`}
                        x1={mp.shortLabel}
                        x2={mp.shortLabel}
                        isFront={false}
                        fill="#f3f1ec"
                        fillOpacity={0.9}
                        stroke="#cbc6ba"
                        strokeDasharray="3 3"
                        label={{
                          value: 'No accounts',
                          position: 'insideTop',
                          fill: '#5b6d6a',
                          fontSize: 10,
                        }}
                      />
                    ))}
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 11, fill: '#485b58', fontFamily: 'Inter, sans-serif' }}
                      tickLine={false}
                      axisLine={{ stroke: '#c2bdb2' }}
                      interval={dense ? 'preserveStartEnd' : 0}
                      angle={dense ? -45 : 0}
                      textAnchor={dense ? 'end' : 'middle'}
                    />
                    <YAxis
                      ticks={profitTicks}
                      domain={profitDomain}
                      tickFormatter={formatAxisLakhs}
                      tick={{ fontSize: 11, fill: '#5b6d6a', fontFamily: 'Inter, sans-serif' }}
                      tickLine={false}
                      axisLine={false}
                      width={58}
                    />
                    <ReferenceLine y={0} stroke="#485b58" strokeWidth={1.5} />
                    <Tooltip
                      content={<ChartTooltip metric="profit" />}
                      cursor={{ fill: 'rgba(13, 86, 105, 0.06)' }}
                    />
                    {hasAlternative && (
                      <Bar
                        dataKey="inferredProfitLakhs"
                        name={altLegendLabel}
                        fill="url(#hatch-prof-unverified)"
                        stroke="#8c4607"
                        strokeWidth={1.5}
                        strokeDasharray="4 3"
                        radius={[2, 2, 0, 0]}
                        isAnimationActive={false}
                        barSize={32}
                      />
                    )}
                    <Bar
                      dataKey="profitLakhs"
                      name="Reported profit/loss"
                      radius={[2, 2, 0, 0]}
                      isAnimationActive={false}
                      barSize={32}
                    >
                      {data.map((entry) => (
                        <Cell
                          key={entry.financialYear}
                          fill={
                            entry.isSuspectUnit
                              ? '#d5a14a'
                              : entry.isLoss
                                ? '#a94e45'
                                : '#477a65'
                          }
                          stroke={entry.isSuspectUnit ? '#7d4c08' : 'none'}
                          strokeWidth={entry.isSuspectUnit ? 1.5 : 0}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="ed-chart-legend" aria-hidden="true">
                <span className="legend-item">
                  <span className="legend-swatch ed-swatch--sage" />
                  Profit
                </span>
                <span className="legend-item">
                  <span className="legend-swatch ed-swatch--brick" />
                  Loss
                </span>
                {hasAlternative && (
                  <span className="legend-item">
                    <span className="legend-swatch ed-swatch--hatch" />
                    {altLegendLabel}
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
                    <strong>Missing FY {mp.financialYear}:</strong> No accounts filing is in this
                    file. Shown as a blank gap (never zero); this does not mean the company failed
                    to file.
                  </p>
                </div>
              ))}

              {suspectPoints.map((sp) => (
                <div key={`note-susp-${sp.financialYear}`} className="ed-chart-note ed-chart-note--warn">
                  <AlertTriangle size={15} aria-hidden="true" />
                  <p>
                    <strong>Suspected unit error in FY {sp.financialYear}:</strong> Solid bar shows
                    the reported value (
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
                          The hatched outline shows{' '}
                          <strong>If {sp.suggestedUnit} (unverified)</strong>:{' '}
                          <span className="tabular-nums">
                            {formatInrCompact(sp.inferredRevenueInr)}
                          </span>{' '}
                          revenue,{' '}
                          <span className="tabular-nums">
                            {formatInrCompact(sp.inferredProfitInr)}
                          </span>{' '}
                          profit. This is a hypothesis, not a confirmed correction.
                        </>
                      )}
                  </p>
                </div>
              ))}
            </div>
          )}

          <details className="disclosure ed-table-disclosure">
            <summary className="disclosure__summary">
              <span>View financial table ({data.length} years)</span>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className="disclosure__body">
              <div className="table-scroll">
                <table className="ed-data-table">
                  <caption className="sr-only">
                    Annual reported revenue, reported profit or loss, alternative unverified
                    interpretation where flagged, and filing references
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
                      {hasAlternative && <th scope="col">{altLegendLabel}</th>}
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
                            ? 'No accounts'
                            : formatInrCompact(row.revenueInr)}
                        </td>
                        <td
                          className={`col-num tabular-nums ${row.isLoss ? 'ed-cell--loss' : ''}`}
                        >
                          {row.isMissing || row.profitInr === null
                            ? 'No accounts'
                            : row.isLoss
                              ? `Loss: ${formatInrCompact(Math.abs(row.profitInr))}`
                              : formatInrCompact(row.profitInr)}
                        </td>
                        <td>{row.unitStatusLabel}</td>
                        {hasAlternative && (
                          <td className="tabular-nums">
                            {row.isSuspectUnit &&
                            row.suggestedUnit &&
                            row.inferredRevenueInr !== null &&
                            row.inferredProfitInr !== null
                              ? `${formatInrCompact(row.inferredRevenueInr)} / ${formatInrCompact(row.inferredProfitInr)}`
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
