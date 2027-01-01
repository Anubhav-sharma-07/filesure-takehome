import { FlaskConical, Upload } from 'lucide-react';
import { formatInrCompact } from '../lib/buildStory.ts';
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
  const maxRev = positiveRevs.length > 0 ? Math.max(...positiveRevs) : 0;
  const safeMax = maxRev > 0 ? maxRev : 1;

  const hasMissing = points.some((p) => p.isMissing);
  const hasSuspect = points.some((p) => p.isSuspectUnit);
  const periodLabel = `FY ${points[0].financialYear}–${points[points.length - 1].financialYear}`;
  const manyYears = points.length > 10;

  return (
    <figure className="hero-spark" aria-label={`Reported revenue trajectory for ${periodLabel}`}>
      <div className="hero-spark__head">
        <span className="hero-spark__title">Reported revenue trajectory</span>
        {maxRev > 0 && (
          <span className="hero-spark__peak tabular-nums">
            Peak {formatInrCompact(maxRev)}
          </span>
        )}
      </div>

      <div
        className="hero-spark__track"
        role="img"
        aria-label={`Bar preview of reported revenue across ${points.length} financial years from FY ${points[0].financialYear} to FY ${points[points.length - 1].financialYear}${hasMissing ? ', with missing-year gap' : ''}${hasSuspect ? ', with suspected unit error flagged for review' : ''}`}
      >
        {points.map((pt, idx) => {
          const isEdge = idx === 0 || idx === points.length - 1;
          const showCompactLabel = !manyYears || isEdge || pt.isMissing || pt.isSuspectUnit;
          const val = pt.isMissing ? 0 : Math.max(0, pt.revenueInr ?? 0);
          const heightPct = val === 0 ? 0 : Math.max(4, Math.round((val / safeMax) * 100));

          const tooltipText = pt.isMissing
            ? `FY ${pt.financialYear}: No accounts in file (gap, not zero)`
            : pt.isSuspectUnit
              ? `FY ${pt.financialYear}: ${pt.revenueInr !== null ? formatInrCompact(pt.revenueInr) : '—'} reported — suspected unit error (unverified, review required)`
              : `FY ${pt.financialYear}: ${pt.revenueInr !== null ? formatInrCompact(pt.revenueInr) : '—'} reported`;

          return (
            <div
              key={pt.financialYear}
              className="hero-spark__col"
              title={tooltipText}
            >
              <div className="hero-spark__bar-area">
                {pt.isMissing ? (
                  <div className="hero-spark__bar hero-spark__bar--missing">
                    <span className="hero-spark__gap-mark" aria-hidden="true">
                      –
                    </span>
                  </div>
                ) : pt.isSuspectUnit ? (
                  <>
                    <div className="hero-spark__flag" aria-hidden="true">
                      <span className="hero-spark__flag-dot">?</span>
                      <span className="hero-spark__flag-stem" />
                    </div>
                    {heightPct > 0 && (
                      <div
                        className="hero-spark__bar hero-spark__bar--suspect"
                        style={{ height: `${heightPct}%` }}
                      />
                    )}
                  </>
                ) : (
                  heightPct > 0 && (
                    <div
                      className="hero-spark__bar hero-spark__bar--reported"
                      style={{ height: `${heightPct}%` }}
                    />
                  )
                )}
              </div>
              <span
                className={`hero-spark__tick tabular-nums ${showCompactLabel ? '' : 'hero-spark__tick--desktop-only'} ${pt.isSuspectUnit ? 'hero-spark__tick--warn' : ''} ${pt.isMissing ? 'hero-spark__tick--muted' : ''}`}
              >
                {pt.shortLabel}
              </span>
            </div>
          );
        })}
      </div>

      <figcaption className="hero-spark__legend">
        <span className="hero-spark__legend-item">
          <span className="hero-spark__swatch hero-spark__swatch--reported" aria-hidden="true" />
          Reported
        </span>
        {hasMissing && (
          <span className="hero-spark__legend-item">
            <span className="hero-spark__swatch hero-spark__swatch--missing" aria-hidden="true" />
            No accounts
          </span>
        )}
        {hasSuspect && (
          <span className="hero-spark__legend-item">
            <span className="hero-spark__swatch hero-spark__swatch--suspect" aria-hidden="true" />
            Unit review (reported shown)
          </span>
        )}
      </figcaption>
    </figure>
  );
}

export function Verdict({ companyName, note, dataSource, verdict, years }: VerdictProps) {
  const splitToken = ' Data note: ';
  const splitIdx = verdict.indexOf(splitToken);
  const headline = splitIdx === -1 ? verdict : verdict.slice(0, splitIdx);
  const isSample = dataSource.kind === 'sample';

  const firstYear = years[0]?.financialYear ?? null;
  const lastYear = years[years.length - 1]?.financialYear ?? null;
  const contextSpan = firstYear && lastYear ? `FY ${firstYear}–${lastYear}` : null;

  return (
    <div className="hero-primary">
      <div className="hero-primary__meta">
        <div className="hero-kicker">
          <span className="editorial-eyebrow">Filing Intelligence Report</span>
          {contextSpan && (
            <>
              <span className="hero-kicker__sep" aria-hidden="true">
                ·
              </span>
              <span className="hero-kicker__period tabular-nums">{contextSpan}</span>
            </>
          )}
        </div>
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
