import { FlaskConical, Upload } from 'lucide-react';
import { buildChartData } from '../lib/chartData.ts';
import type { DataSource } from '../lib/inputHandler.ts';
import type { StoryYear } from '../lib/types.ts';

interface VerdictProps {
  companyName: string;
  note: string | null;
  dataSource: DataSource;
  verdict: string;
  years: StoryYear[];
}

function RevenueSparkline({ years }: { years: StoryYear[] }) {
  const points = buildChartData(years);
  if (points.length === 0) return null;

  const positiveRevs = points
    .map((p) => (p.isMissing || p.revenueInr === null ? 0 : Math.max(0, p.revenueInr)))
    .filter((v) => v > 0);
  const maxRev = positiveRevs.length > 0 ? Math.max(...positiveRevs) : 1;

  const height = 46;
  const gap = 5;
  const barWidth = Math.max(8, Math.min(26, Math.floor(280 / Math.max(points.length, 1)) - gap));
  const width = points.length * (barWidth + gap) - gap;

  const hasMissing = points.some((p) => p.isMissing);
  const hasSuspect = points.some((p) => p.isSuspectUnit);

  return (
    <div className="hero-spark">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="hero-spark__svg"
        role="img"
        aria-label="Reported revenue trajectory preview by financial year"
      >
        <line
          x1={0}
          y1={height - 1}
          x2={width}
          y2={height - 1}
          stroke="var(--color-border-strong)"
          strokeWidth={1}
        />
        {points.map((pt, idx) => {
          const x = idx * (barWidth + gap);
          if (pt.isMissing) {
            return (
              <rect
                key={pt.financialYear}
                x={x}
                y={8}
                width={barWidth}
                height={height - 9}
                rx={2}
                fill="var(--color-stone-soft)"
                stroke="var(--color-border-strong)"
                strokeDasharray="2 2"
                strokeWidth={1}
              >
                <title>FY {pt.financialYear}: Missing accounts</title>
              </rect>
            );
          }

          const val = Math.max(0, pt.revenueInr ?? 0);
          const barH = val === 0 ? 0 : Math.max(2, Math.round((val / maxRev) * (height - 8)));
          const y = height - 1 - barH;

          return (
            <g key={pt.financialYear}>
              {pt.isSuspectUnit && (
                <rect
                  x={x}
                  y={8}
                  width={barWidth}
                  height={height - 9}
                  rx={2}
                  fill="var(--color-amber-bg)"
                  stroke="var(--color-amber)"
                  strokeDasharray="2 2"
                  strokeWidth={1}
                />
              )}
              {barH > 0 && (
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barH}
                  rx={1.5}
                  fill={pt.isSuspectUnit ? 'var(--color-amber)' : 'var(--color-spruce)'}
                />
              )}
              <title>
                FY {pt.financialYear}:{' '}
                {pt.isSuspectUnit ? 'Suspected unit issue (reported plotted)' : 'Reported revenue'}
              </title>
            </g>
          );
        })}
      </svg>
      <p className="hero-spark__caption">
        Reported revenue trend · FY {points[0].financialYear}–{points[points.length - 1].financialYear}
        {hasMissing ? ' · dashed = missing' : ''}
        {hasSuspect ? ' · amber = unit review' : ''}
      </p>
    </div>
  );
}

export function Verdict({ companyName, note, dataSource, verdict, years }: VerdictProps) {
  const splitToken = ' Data note: ';
  const splitIdx = verdict.indexOf(splitToken);
  const headline = splitIdx === -1 ? verdict : verdict.slice(0, splitIdx);
  const isSample = dataSource.kind === 'sample';

  return (
    <div className="hero-primary">
      <div className="hero-primary__meta">
        <span className="editorial-eyebrow">Filing Intelligence Report</span>
        <span className="editorial-source-mobile">
          {isSample ? (
            <span className="badge badge--warn" title={note ?? 'Made-up sample data'}>
              <FlaskConical size={12} aria-hidden="true" />
              Illustrative sample
            </span>
          ) : (
            <span className="badge badge--accent">
              <Upload size={12} aria-hidden="true" />
              {dataSource.kind === 'file' ? dataSource.name : 'Pasted JSON'}
            </span>
          )}
        </span>
      </div>

      <h1 className="hero-title">{companyName}</h1>
      <p className="hero-headline">{headline}</p>
      <RevenueSparkline years={years} />
    </div>
  );
}
