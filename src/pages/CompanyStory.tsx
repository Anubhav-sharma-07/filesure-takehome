import { lazy, Suspense } from 'react';
import type { StoryModel } from '../lib/types.ts';
import type { DataSource } from '../lib/inputHandler.ts';
import { pluralize } from '../lib/displayFormat.ts';
import { FileSureMark, Header } from '../components/Header.tsx';
import { CompanyOverview } from '../components/CompanyOverview.tsx';
import { Verdict } from '../components/Verdict.tsx';
import { FinancialHighlights } from '../components/FinancialHighlights.tsx';
import { Timeline } from '../components/Timeline.tsx';
import { DataQuality } from '../components/DataQuality.tsx';
import { FileUpload } from '../components/FileUpload.tsx';

const ChartSection = lazy(() =>
  import('../components/ChartSection.tsx').then((m) => ({ default: m.ChartSection })),
);

interface CompanyStoryProps {
  story: StoryModel;
  dataSource: DataSource;
  onStoryLoaded: (story: StoryModel, source: DataSource) => void;
  onResetSample: () => void;
}

export function CompanyStory({
  story,
  dataSource,
  onStoryLoaded,
  onResetSample,
}: CompanyStoryProps) {
  const sourceLabel =
    dataSource.kind === 'sample'
      ? 'Illustrative sample'
      : dataSource.kind === 'file'
        ? dataSource.name
        : 'Pasted JSON';

  const periodLabel =
    story.summary.firstYear && story.summary.latestYear
      ? story.summary.firstYear === story.summary.latestYear
        ? `FY ${story.summary.firstYear}`
        : `FY ${story.summary.firstYear}–${story.summary.latestYear}`
      : 'No accounts period';

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Header note={story.company.note} dataSource={dataSource} />

      <main id="main-content" className="page-main">
        <section id="summary" className="hero-section" aria-label="Executive overview">
          <div className="band band--paper band--hero">
            <div className="container">
              <div className="hero-split">
                <Verdict
                  companyName={story.company.name}
                  note={story.company.note}
                  dataSource={dataSource}
                  verdict={story.summary.verdict}
                  years={story.years}
                />
                <CompanyOverview story={story} />
              </div>
            </div>
          </div>

          <div className="band band--spruce band--spruce-tight">
            <div className="container">
              <FinancialHighlights summary={story.summary} years={story.years} />
            </div>
          </div>
        </section>

        <div className="band band--white">
          <div className="container">
            <Suspense
              fallback={
                <section id="charts" className="ed-chapter" aria-label="Loading financial charts">
                  <div className="ed-chapter__header">
                    <span className="brief-eyebrow">01 / Financial trends</span>
                    <h2 className="section-title">Revenue and profitability over time</h2>
                    <p className="section-subtitle">Loading interactive charts…</p>
                  </div>
                </section>
              }
            >
              <ChartSection years={story.years} />
            </Suspense>
          </div>
        </div>

        <div className="band band--paper">
          <div className="container">
            <Timeline years={story.years} allEvents={story.events} />
          </div>
        </div>

        <div className="band band--stone">
          <div className="container">
            <DataQuality
              issues={story.issues}
              conflictHistory={story.conflictHistory}
              years={story.years}
            />
          </div>
        </div>

        <div className="band band--paper">
          <div className="container">
            <FileUpload
              dataSource={dataSource}
              onStoryLoaded={onStoryLoaded}
              onResetSample={onResetSample}
            />
          </div>
        </div>
      </main>

      <footer className="band band--ink colophon">
        <div className="container colophon__inner">
          <div className="colophon__masthead">
            <div className="colophon__brand">
              <FileSureMark size={24} />
              <div className="colophon__brand-copy">
                <span className="colophon__wordmark">FileSure</span>
                <span className="colophon__descriptor">Filing Intelligence Report</span>
              </div>
            </div>

            <dl className="colophon__stamp" aria-label="Active report metadata">
              <div className="colophon__stamp-item">
                <dt>Source</dt>
                <dd>{sourceLabel}</dd>
              </div>
              <div className="colophon__stamp-item">
                <dt>Period</dt>
                <dd className="tabular-nums">{periodLabel}</dd>
              </div>
              <div className="colophon__stamp-item">
                <dt>Records read</dt>
                <dd className="tabular-nums">{pluralize(story.summary.totalFilingsRead, 'record')}</dd>
              </div>
            </dl>
          </div>

          <div className="colophon__grid">
            <div className="colophon__col">
              <h2 className="colophon__heading">About &amp; methodology</h2>
              <p className="colophon__text">
                FileSure turns company filing records into a readable, traceable report. Each
                record is checked for missing fields, converted to whole rupees, grouped by Indian
                financial year (April–March), checked for duplicates, revisions, missing years, and
                unusual jumps, and linked back to its original filing ID.
              </p>
            </div>

            <div className="colophon__col">
              <h2 className="colophon__heading">Limitations &amp; disclaimer</h2>
              <p className="colophon__text">
                {dataSource.kind === 'sample'
                  ? 'The default company and every figure are illustrative sample data for demonstration — they do not represent a real company or official MCA filing. '
                  : 'Currently displaying data loaded in this browser session. '}
                Missing years are never treated as zero, suspected unit errors remain unverified
                hypotheses requiring human review, and these checks do not replace verifying
                original signed documents.
              </p>
            </div>

            <div className="colophon__col">
              <h2 className="colophon__heading">Key definitions</h2>
              <dl className="colophon__defs">
                <div>
                  <dt>Financial year (FY)</dt>
                  <dd>Indian accounting period from 1 April to 31 March.</dd>
                </div>
                <div>
                  <dt>Revenue / Profit (Loss)</dt>
                  <dd>Reported top-line sales and net bottom-line result in INR.</dd>
                </div>
                <div>
                  <dt>Revised filing</dt>
                  <dd>A later filing for the same FY; earlier versions stay preserved.</dd>
                </div>
                <div>
                  <dt>Suspected unit error</dt>
                  <dd>Figure over 20× off neighbouring years; kept reported for human review.</dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="colophon__bar">
            <span>Processed locally in your browser · No server upload · No database</span>
            <span className="colophon__bar-meta">
              Reported values are never silently overwritten
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
