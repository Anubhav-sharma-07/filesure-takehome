import { useEffect, useState } from 'react';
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
import { pluralize } from '../lib/displayFormat.ts';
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
        {point.filingId && <span className="ed-tooltip__ref">{point.filingId}</span>}
      </div>

      {point.isMissing ? (
        <>
          <div className="ed-tooltip__row">No accounts in this file</div>
          <div className="ed-tooltip__meta">Shown as a blank gap, never zero.</div>
        </>
      ) : (
        <>
          <div className="ed-tooltip__row tabular-nums">
            <span className="ed-tooltip__key">
              {metric === 'revenue'
                ? 'Reported'
                : point.isLoss
                  ? 'Reported loss'
                  : 'Reported profit'}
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
          <span className="ed-tooltip__warn-label">If {point.suggestedUnit} (unverified):</span>{' '}
          <strong className="tabular-nums">{formatInrCompact(altInr)}</strong>
        </div>
      )}
    </div>
  );
}

interface ViewBox {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

function renderMissingGapLabel(isNarrow: boolean) {
  return ({ viewBox }: { viewBox?: ViewBox }) => {
    const x = viewBox?.x ?? 0;
    const y = viewBox?.y ?? 0;
    const width = viewBox?.width ?? 0;
    const height = viewBox?.height ?? 0;
    const cx = x + width / 2;

    if (isNarrow) {
      const cy = y + height / 2;
      return (
        <text
          x={cx}
          y={cy}
          fill="#536461"
          fontSize={9}
          fontFamily="Inter, sans-serif"
          fontWeight={500}
          textAnchor="middle"
          dominantBaseline="central"
          transform={`rotate(-90 ${cx} ${cy})`}
        >
          No accounts
        </text>
      );
    }

    return (
      <text
        x={cx}
        y={y + 13}
        fill="#536461"
        fontSize={10}
        fontFamily="Inter, sans-serif"
        fontWeight={500}
        textAnchor="middle"
      >
        No accounts
      </text>
    );
  };
}

export function ChartSection({ years }: ChartSectionProps) {
  const [viewportMode, setViewportMode] = useState<'narrow' | 'tablet' | 'desktop'>(() => {
    if (typeof window === 'undefined') return 'desktop';
    if (window.innerWidth < 520) return 'narrow';
    if (window.innerWidth < 900) return 'tablet';
    return 'desktop';
  });

  useEffect(() => {
    const update = () => {
      if (window.innerWidth < 520) setViewportMode('narrow');
      else if (window.innerWidth < 900) setViewportMode('tablet');
      else setViewportMode('desktop');
    };
    window.addEventListener('resize', update, { passive: true });
    return () => window.removeEventListener('resize', update);
  }, []);

  const isNarrow = viewportMode === 'narrow';
  const angleTicks = isNarrow || years.length > 12;
  const revBarSize = isNarrow ? 20 : viewportMode === 'tablet' ? 36 : 42;
  const profBarSize = isNarrow ? 20 : viewportMode === 'tablet' ? 38 : 52;
  const xTickFontSize = isNarrow ? 10 : 11;
  const yAxisWidth = isNarrow ? 48 : 58;

  const data = buildChartData(years);
  const missingPoints = data.filter((d) => d.isMissing);
  const suspectPoints = data.filter((d) => d.isSuspectUnit);
  const suspectYears = years.filter((y) => y.status === 'suspected-unit-error' && y.unitAnomaly);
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

  // Derived exhibit summary metrics (strictly reported non-missing values)
  const reportedPoints = data.filter((d) => !d.isMissing && d.revenueInr !== null);
  const firstReported = reportedPoints[0] ?? null;
  const latestReported = reportedPoints[reportedPoints.length - 1] ?? null;
  const peakRevenuePt =
    reportedPoints.length > 0
      ? reportedPoints.reduce((best, curr) =>
          (curr.revenueInr ?? -Infinity) > (best.revenueInr ?? -Infinity) ? curr : best,
        )
      : null;

  const reportedProfitPts = data.filter((d) => !d.isMissing && d.profitInr !== null);
  const profitYearsCount = reportedProfitPts.filter((d) => (d.profitInr ?? 0) >= 0).length;
  const lossPoints = reportedProfitPts.filter((d) => d.isLoss);
  const peakProfitPt =
    reportedProfitPts.length > 0
      ? reportedProfitPts.reduce((best, curr) =>
          (curr.profitInr ?? -Infinity) > (best.profitInr ?? -Infinity) ? curr : best,
        )
      : null;
  const deepestLossPt =
    lossPoints.length > 0
      ? lossPoints.reduce((worst, curr) =>
          (curr.profitInr ?? Infinity) < (worst.profitInr ?? Infinity) ? curr : worst,
        )
      : null;

  return (
    <section id="charts" className="ed-chapter" aria-labelledby="charts-heading">
      <div className="ed-chapter__header">
        <span className="brief-eyebrow">01 / Financial exhibits</span>
        <h2 id="charts-heading" className="section-title">
          Revenue and profitability across reported years
        </h2>
        <p className="section-subtitle">
          Solid bars show reported figures on separate scales. Missing years remain blank gaps, and
          any suspected unit error is shown beside an unverified hatched outline.
        </p>
      </div>

      {data.length === 0 ? (
        <p className="section-subtitle">No accounts filings are available to plot yet.</p>
      ) : (
        <div className="exhibits-stack">
          {/* EXHIBIT 01 — Lead Revenue Figure */}
          <article
            className="exhibit exhibit--lead"
            role="region"
            aria-label="Exhibit 01: Annual reported revenue"
          >
            <div className="exhibit__header">
              <div className="exhibit__title-wrap">
                <span className="exhibit__code tabular-nums">01 — Revenue</span>
                <h3 className="exhibit__title">Reported annual revenue</h3>
                <p className="exhibit__desc">
                  Top-line sales as filed each Indian financial year (April–March).
                  {suspectPoints.length > 0 &&
                    ` ${suspectPoints.map((s) => `FY ${s.financialYear}`).join(', ')} is flagged for unit review; the hatched outline shows the unverified alternative.`}
                </p>
              </div>
              <span className="exhibit__unit">₹ crore</span>
            </div>

            <div className={`exhibit__lead-grid ${suspectYears.length === 0 ? 'exhibit__lead-grid--solo' : ''}`}>
              <div className="exhibit__plot-col">
                <div className="chart-canvas chart-canvas--lead">
                  <ResponsiveContainer width="100%" height={308}>
                    <BarChart
                      data={data}
                      margin={{ top: 18, right: isNarrow ? 8 : 12, left: 0, bottom: angleTicks ? 30 : 8 }}
                      barGap={-revBarSize}
                    >
                      <defs>
                        <pattern
                          id="hatch-rev-unverified"
                          width="6"
                          height="6"
                          patternTransform="rotate(45 0 0)"
                          patternUnits="userSpaceOnUse"
                        >
                          <line
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="6"
                            stroke="#8c4607"
                            strokeWidth="1.5"
                            strokeOpacity="0.5"
                          />
                        </pattern>
                      </defs>
                      <CartesianGrid stroke="#e8e5dd" strokeDasharray="2 3" vertical={false} />
                      {missingPoints.map((mp) => (
                        <ReferenceArea
                          key={`gap-rev-${mp.financialYear}`}
                          x1={mp.shortLabel}
                          x2={mp.shortLabel}
                          isFront={false}
                          fill="#f2f0ea"
                          fillOpacity={0.95}
                          stroke="#c2bdb2"
                          strokeDasharray="3 3"
                          label={renderMissingGapLabel(isNarrow)}
                        />
                      ))}
                      <XAxis
                        dataKey="shortLabel"
                        tick={{
                          fontSize: xTickFontSize,
                          fill: '#485b58',
                          fontFamily: 'Inter, sans-serif',
                        }}
                        tickLine={false}
                        axisLine={{ stroke: '#c2bdb2' }}
                        interval={dense ? 'preserveStartEnd' : 0}
                        angle={angleTicks ? -40 : 0}
                        textAnchor={angleTicks ? 'end' : 'middle'}
                        height={angleTicks ? 42 : 28}
                      />
                      <YAxis
                        tickFormatter={formatAxisCrores}
                        tick={{ fontSize: xTickFontSize, fill: '#536461', fontFamily: 'Inter, sans-serif' }}
                        tickLine={false}
                        axisLine={false}
                        width={yAxisWidth}
                      />
                      <ReferenceLine y={0} stroke="#263b38" strokeWidth={1.3} />
                      <Tooltip
                        content={<ChartTooltip metric="revenue" />}
                        cursor={{ fill: 'rgba(13, 86, 105, 0.05)' }}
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
                          barSize={revBarSize}
                        />
                      )}
                      <Bar
                        dataKey="revenueCrores"
                        name="Reported revenue"
                        radius={[2, 2, 0, 0]}
                        isAnimationActive={false}
                        barSize={revBarSize}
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
              </div>

              {suspectYears.length > 0 && (
                <aside className="exhibit-review-rail" aria-label="Unit review evidence">
                  {suspectYears.map((sy) => {
                    const anomaly = sy.unitAnomaly!;
                    return (
                      <div key={sy.financialYear} className="unit-review-block">
                        <div className="unit-review-block__head">
                          <span className="unit-review-block__kicker">
                            <AlertTriangle size={13} aria-hidden="true" />
                            Unit review · FY {sy.financialYear}
                          </span>
                          <span className="filing-ref">{anomaly.filingId}</span>
                        </div>

                        <table className="unit-compare-table">
                          <caption className="sr-only">
                            Comparison between reported values and unverified alternative unit for
                            FY {sy.financialYear}
                          </caption>
                          <thead>
                            <tr>
                              <th scope="col">Basis</th>
                              <th scope="col" className="col-num">
                                Revenue
                              </th>
                              <th scope="col" className="col-num">
                                Profit
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <th scope="row">
                                Reported
                                <span className="unit-compare-sub">({anomaly.originalUnit})</span>
                              </th>
                              <td className="col-num tabular-nums">
                                {formatInrCompact(anomaly.originalRevenueInr)}
                              </td>
                              <td className="col-num tabular-nums">
                                {formatInrCompact(anomaly.originalProfitInr)}
                              </td>
                            </tr>
                            {anomaly.suggestedUnit &&
                              anomaly.inferredRevenueInr !== null &&
                              anomaly.inferredProfitInr !== null && (
                                <tr className="unit-compare-alt">
                                  <th scope="row">
                                    If {anomaly.suggestedUnit}*
                                    <span className="unit-compare-sub">(unverified)</span>
                                  </th>
                                  <td className="col-num tabular-nums">
                                    {formatInrCompact(anomaly.inferredRevenueInr)}
                                  </td>
                                  <td className="col-num tabular-nums">
                                    {formatInrCompact(anomaly.inferredProfitInr)}
                                  </td>
                                </tr>
                              )}
                          </tbody>
                        </table>

                        <p className="unit-review-block__reason">{anomaly.evidence}</p>
                        <p className="unit-review-block__foot">
                          *Hypothesis for review only. The original filing stays recorded as{' '}
                          <strong>{anomaly.originalUnit}</strong>.
                        </p>
                      </div>
                    );
                  })}
                </aside>
              )}
            </div>

            <dl className="exhibit__strip" aria-label="Revenue exhibit summary">
              <div className="exhibit__stat">
                <dt>First reported</dt>
                <dd className="tabular-nums">
                  {firstReported && firstReported.revenueInr !== null
                    ? `${formatInrCompact(firstReported.revenueInr)}`
                    : '—'}
                  {firstReported && (
                    <span className="exhibit__stat-sub">FY {firstReported.financialYear}</span>
                  )}
                </dd>
              </div>
              <div className="exhibit__stat">
                <dt>Peak reported</dt>
                <dd className="tabular-nums">
                  {peakRevenuePt && peakRevenuePt.revenueInr !== null
                    ? formatInrCompact(peakRevenuePt.revenueInr)
                    : '—'}
                  {peakRevenuePt && (
                    <span className="exhibit__stat-sub">FY {peakRevenuePt.financialYear}</span>
                  )}
                </dd>
              </div>
              <div className="exhibit__stat">
                <dt>Latest reported</dt>
                <dd className="tabular-nums">
                  {latestReported && latestReported.revenueInr !== null
                    ? formatInrCompact(latestReported.revenueInr)
                    : '—'}
                  {latestReported && (
                    <span className="exhibit__stat-sub">FY {latestReported.financialYear}</span>
                  )}
                </dd>
              </div>
              <div className="exhibit__stat">
                <dt>Missing years</dt>
                <dd className="tabular-nums">
                  {missingPoints.length}
                  <span className="exhibit__stat-sub">
                    {missingPoints.length > 0
                      ? missingPoints.map((mp) => `FY ${mp.financialYear}`).join(', ')
                      : 'None in range'}
                  </span>
                </dd>
              </div>
            </dl>
          </article>

          {/* EXHIBIT 02 — Full-Width Profitability Diverging Figure */}
          <article
            className="exhibit exhibit--profit"
            role="region"
            aria-label="Exhibit 02: Annual reported profit and loss"
          >
            <div className="exhibit__header">
              <div className="exhibit__title-wrap">
                <span className="exhibit__code exhibit__code--profit tabular-nums">
                  02 — Profitability
                </span>
                <h3 className="exhibit__title">Annual profit &amp; loss cycles</h3>
                <p className="exhibit__desc">
                  Reported bottom-line result relative to the ₹0 baseline — profits rise above zero
                  and losses extend below. Missing years remain blank gaps, never zero.
                </p>
              </div>
              <span className="exhibit__unit">₹ lakh</span>
            </div>

            <div className="chart-canvas chart-canvas--profit">
              <ResponsiveContainer width="100%" height={268}>
                <BarChart
                  data={data}
                  margin={{ top: 18, right: isNarrow ? 8 : 14, left: 0, bottom: angleTicks ? 30 : 8 }}
                  barGap={-profBarSize}
                >
                  <defs>
                    <pattern
                      id="hatch-prof-unverified"
                      width="6"
                      height="6"
                      patternTransform="rotate(45 0 0)"
                      patternUnits="userSpaceOnUse"
                    >
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="6"
                        stroke="#8c4607"
                        strokeWidth="1.5"
                        strokeOpacity="0.5"
                      />
                    </pattern>
                  </defs>
                  <CartesianGrid stroke="#e8e5dd" strokeDasharray="2 3" vertical={false} />
                  {missingPoints.map((mp) => (
                    <ReferenceArea
                      key={`gap-prof-${mp.financialYear}`}
                      x1={mp.shortLabel}
                      x2={mp.shortLabel}
                      isFront={false}
                      fill="#f2f0ea"
                      fillOpacity={0.95}
                      stroke="#c2bdb2"
                      strokeDasharray="3 3"
                      label={renderMissingGapLabel(isNarrow)}
                    />
                  ))}
                  <XAxis
                    dataKey="shortLabel"
                    tick={{
                      fontSize: xTickFontSize,
                      fill: '#485b58',
                      fontFamily: 'Inter, sans-serif',
                    }}
                    tickLine={false}
                    axisLine={{ stroke: '#c2bdb2' }}
                    interval={dense ? 'preserveStartEnd' : 0}
                    angle={angleTicks ? -40 : 0}
                    textAnchor={angleTicks ? 'end' : 'middle'}
                    height={angleTicks ? 42 : 28}
                  />
                  <YAxis
                    ticks={profitTicks}
                    domain={profitDomain}
                    tickFormatter={formatAxisLakhs}
                    tick={{ fontSize: xTickFontSize, fill: '#536461', fontFamily: 'Inter, sans-serif' }}
                    tickLine={false}
                    axisLine={false}
                    width={yAxisWidth}
                  />
                  <ReferenceLine y={0} stroke="#263b38" strokeWidth={1.6} />
                  <Tooltip
                    content={<ChartTooltip metric="profit" />}
                    cursor={{ fill: 'rgba(13, 86, 105, 0.05)' }}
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
                      barSize={profBarSize}
                    />
                  )}
                  <Bar
                    dataKey="profitLakhs"
                    name="Reported profit/loss"
                    radius={[2, 2, 0, 0]}
                    isAnimationActive={false}
                    barSize={profBarSize}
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
                Profit (above ₹0)
              </span>
              <span className="legend-item">
                <span className="legend-swatch ed-swatch--brick" />
                Loss (below ₹0)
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

            <dl className="exhibit__strip" aria-label="Profitability exhibit summary">
              <div className="exhibit__stat">
                <dt>Profitable years</dt>
                <dd className="tabular-nums">
                  {profitYearsCount}
                  <span className="exhibit__stat-sub">
                    of {pluralize(reportedProfitPts.length, 'reported year')}
                  </span>
                </dd>
              </div>
              <div className="exhibit__stat">
                <dt>Loss-making years</dt>
                <dd className={`tabular-nums ${lossPoints.length > 0 ? 'ed-cell--loss' : ''}`}>
                  {lossPoints.length}
                  <span className="exhibit__stat-sub">
                    {lossPoints.length > 0
                      ? lossPoints.map((lp) => `FY ${lp.financialYear}`).join(', ')
                      : 'None in reported accounts'}
                  </span>
                </dd>
              </div>
              <div className="exhibit__stat">
                <dt>Highest reported profit</dt>
                <dd className="tabular-nums">
                  {peakProfitPt && peakProfitPt.profitInr !== null
                    ? formatInrCompact(peakProfitPt.profitInr)
                    : '—'}
                  {peakProfitPt && (
                    <span className="exhibit__stat-sub">FY {peakProfitPt.financialYear}</span>
                  )}
                </dd>
              </div>
              <div className="exhibit__stat">
                <dt>Deepest reported loss</dt>
                <dd className={`tabular-nums ${deepestLossPt ? 'ed-cell--loss' : ''}`}>
                  {deepestLossPt && deepestLossPt.profitInr !== null
                    ? `−${formatInrCompact(Math.abs(deepestLossPt.profitInr))}`
                    : 'None'}
                  {deepestLossPt && (
                    <span className="exhibit__stat-sub">FY {deepestLossPt.financialYear}</span>
                  )}
                </dd>
              </div>
            </dl>
          </article>

          {missingPoints.length > 0 && (
            <div className="exhibit-gap-note" role="note">
              <MinusCircle size={15} aria-hidden="true" />
              <p>
                <strong>
                  Missing {missingPoints.map((mp) => `FY ${mp.financialYear}`).join(', ')}:
                </strong>{' '}
                No accounts filing appears in this file. Left as blank gaps (never plotted as zero);
                this does not prove the company failed to file.
              </p>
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
        </div>
      )}
    </section>
  );
}
