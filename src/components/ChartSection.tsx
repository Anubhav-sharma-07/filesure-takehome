import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronDown } from 'lucide-react';
import { buildChartData, formatAxisCrores, formatAxisLakhs } from '../lib/chartData.ts';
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

function ChartTooltip({ active, payload, metric }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  const rawInr = metric === 'revenue' ? point.revenueInr : point.profitInr;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__header">
        <span className="chart-tooltip__title">FY {point.financialYear}</span>
        {point.filingId && <span className="chart-tooltip__id">{point.filingId}</span>}
      </div>
      {point.isMissing ? (
        <div className="chart-tooltip__row">Missing accounts — not treated as zero</div>
      ) : (
        <>
          <div className="chart-tooltip__row tabular-nums">
            <strong>{metric === 'revenue' ? 'Reported revenue:' : point.isLoss ? 'Reported loss:' : 'Reported profit:'}</strong>{' '}
            {rawInr !== null ? formatInrCompact(rawInr) : '—'}
          </div>
          {rawInr !== null && (
            <div className="chart-tooltip__meta tabular-nums">
              Normalized: ₹{rawInr.toLocaleString('en-IN')}
            </div>
          )}
          {(metric === 'revenue' ? point.yoyRevenueLabel : point.yoyProfitLabel) && (
            <div className="chart-tooltip__meta">
              {metric === 'revenue' ? point.yoyRevenueLabel : point.yoyProfitLabel}
            </div>
          )}
        </>
      )}
      <div className="chart-tooltip__meta">{point.unitStatusLabel}</div>
      {point.isSuspectUnit && point.suggestedUnit && (
        <div className="chart-tooltip__warn">
          Unverified hypothesis ({point.suggestedUnit}):{' '}
          {metric === 'revenue' && point.inferredRevenueInr !== null
            ? formatInrCompact(point.inferredRevenueInr)
            : metric === 'profit' && point.inferredProfitInr !== null
              ? formatInrCompact(point.inferredProfitInr)
              : '—'}{' '}
          (not plotted)
        </div>
      )}
    </div>
  );
}

export function ChartSection({ years }: ChartSectionProps) {
  const data = buildChartData(years);
  const missingYears = data.filter((d) => d.isMissing).map((d) => `FY ${d.financialYear}`);
  const suspectYears = data.filter((d) => d.isSuspectUnit).map((d) => `FY ${d.financialYear}`);
  const dense = data.length > 12;

  return (
    <section id="charts" className="section-card" aria-labelledby="charts-heading">
      <div className="section-header">
        <h2 id="charts-heading" className="section-title">
          Revenue and profit trends
        </h2>
        <p className="section-subtitle">
          Plotted on separate scales using reported figures only. Missing years remain blank gaps
          (never zero), and suspected unit issues are highlighted in amber rather than replaced.
        </p>
      </div>

      {data.length === 0 ? (
        <p className="section-subtitle">No accounts filings are available to plot yet.</p>
      ) : (
        <>
          <div className="charts-grid">
            <div className="chart-card" role="region" aria-label="Annual reported revenue chart">
              <div className="chart-card__header">
                <h3 className="chart-card__title">Reported revenue (₹ Cr)</h3>
                <p className="chart-card__desc">
                  Each bar shows the normalized reported figure from its official Accounts filing.
                </p>
              </div>
              <div className="chart-canvas">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={data}
                    margin={{ top: 12, right: 8, left: 0, bottom: dense ? 24 : 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e1e6ec" vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                      interval={dense ? 'preserveStartEnd' : 0}
                      angle={dense ? -45 : 0}
                      textAnchor={dense ? 'end' : 'middle'}
                    />
                    <YAxis
                      tickFormatter={formatAxisCrores}
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickLine={false}
                      axisLine={false}
                      width={56}
                    />
                    <Tooltip
                      content={<ChartTooltip metric="revenue" />}
                      cursor={{ fill: 'rgba(15, 94, 122, 0.06)' }}
                    />
                    <Bar
                      dataKey="revenueCrores"
                      name="Reported revenue"
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                      maxBarSize={42}
                    >
                      {data.map((entry) => (
                        <Cell
                          key={entry.financialYear}
                          fill={entry.isSuspectUnit ? '#d97706' : '#0f5e7a'}
                          stroke={entry.isSuspectUnit ? '#8a4b08' : 'none'}
                          strokeWidth={entry.isSuspectUnit ? 1.5 : 0}
                          strokeDasharray={entry.isSuspectUnit ? '3 2' : undefined}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="chart-legend" aria-hidden="true">
                <span className="legend-item">
                  <span className="legend-swatch legend-swatch--accent" />
                  Reported
                </span>
                {suspectYears.length > 0 && (
                  <span className="legend-item">
                    <span className="legend-swatch legend-swatch--suspect" />
                    Suspected unit issue ({suspectYears.join(', ')})
                  </span>
                )}
                {missingYears.length > 0 && (
                  <span className="legend-item">
                    <span className="legend-swatch legend-swatch--gap" />
                    Gap = missing ({missingYears.join(', ')})
                  </span>
                )}
              </div>
            </div>

            <div className="chart-card" role="region" aria-label="Annual reported profit and loss chart">
              <div className="chart-card__header">
                <h3 className="chart-card__title">Reported profit &amp; loss (₹ lakh)</h3>
                <p className="chart-card__desc">
                  Profit appears above the zero line; losses appear below the zero line.
                </p>
              </div>
              <div className="chart-canvas">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={data}
                    margin={{ top: 12, right: 8, left: 0, bottom: dense ? 24 : 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e1e6ec" vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                      interval={dense ? 'preserveStartEnd' : 0}
                      angle={dense ? -45 : 0}
                      textAnchor={dense ? 'end' : 'middle'}
                    />
                    <YAxis
                      tickFormatter={formatAxisLakhs}
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickLine={false}
                      axisLine={false}
                      width={52}
                    />
                    <ReferenceLine y={0} stroke="#475569" strokeWidth={1.5} />
                    <Tooltip
                      content={<ChartTooltip metric="profit" />}
                      cursor={{ fill: 'rgba(15, 94, 122, 0.06)' }}
                    />
                    <Bar
                      dataKey="profitLakhs"
                      name="Reported profit/loss"
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                      maxBarSize={42}
                    >
                      {data.map((entry) => (
                        <Cell
                          key={entry.financialYear}
                          fill={
                            entry.isSuspectUnit
                              ? '#d97706'
                              : entry.isLoss
                                ? '#9f2d2d'
                                : '#0f5e7a'
                          }
                          stroke={entry.isSuspectUnit ? '#8a4b08' : 'none'}
                          strokeWidth={entry.isSuspectUnit ? 1.5 : 0}
                          strokeDasharray={entry.isSuspectUnit ? '3 2' : undefined}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="chart-legend" aria-hidden="true">
                <span className="legend-item">
                  <span className="legend-swatch legend-swatch--accent" />
                  Profit
                </span>
                <span className="legend-item">
                  <span className="legend-swatch legend-swatch--loss" />
                  Loss (below zero)
                </span>
                {suspectYears.length > 0 && (
                  <span className="legend-item">
                    <span className="legend-swatch legend-swatch--suspect" />
                    Suspected unit issue
                  </span>
                )}
              </div>
            </div>
          </div>

          <details className="disclosure" style={{ marginTop: 'var(--space-4)' }}>
            <summary className="disclosure__summary">
              <span>View accessible data table ({data.length} years)</span>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className="disclosure__body">
              <div className="table-scroll">
                <table className="data-table">
                  <caption className="sr-only">
                    Annual reported revenue, profit or loss, status, and source filing IDs
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Financial year</th>
                      <th scope="col">Reported revenue</th>
                      <th scope="col">Reported profit / loss</th>
                      <th scope="col">Status</th>
                      <th scope="col">Filing ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((row) => (
                      <tr key={row.financialYear}>
                        <th scope="row">FY {row.financialYear}</th>
                        <td className="tabular-nums">
                          {row.isMissing || row.revenueInr === null
                            ? 'Missing'
                            : formatInrCompact(row.revenueInr)}
                        </td>
                        <td className="tabular-nums">
                          {row.isMissing || row.profitInr === null
                            ? 'Missing'
                            : row.isLoss
                              ? `Loss: ${formatInrCompact(Math.abs(row.profitInr))}`
                              : formatInrCompact(row.profitInr)}
                        </td>
                        <td>{row.unitStatusLabel}</td>
                        <td>{row.filingId ?? '—'}</td>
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
