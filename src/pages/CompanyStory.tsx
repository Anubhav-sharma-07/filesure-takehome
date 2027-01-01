import { lazy, Suspense } from 'react';
import type { StoryModel } from '../lib/types.ts';
import type { DataSource } from '../lib/inputHandler.ts';
import { Header } from '../components/Header.tsx';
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
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Header note={story.company.note} dataSource={dataSource} />
      <main id="main-content" className="container page-main">
        <section id="summary" className="hero-section" aria-label="Executive overview">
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
          <FinancialHighlights summary={story.summary} years={story.years} />
        </section>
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
        <Timeline years={story.years} allEvents={story.events} />
        <DataQuality
          issues={story.issues}
          conflictHistory={story.conflictHistory}
          years={story.years}
        />
        <FileUpload
          dataSource={dataSource}
          onStoryLoaded={onStoryLoaded}
          onResetSample={onResetSample}
        />
      </main>

      <footer className="colophon">
        <div className="container colophon__inner">
          <div className="colophon__grid">
            <div className="colophon__col">
              <h2 className="colophon__heading">About &amp; how it works</h2>
              <p className="colophon__text">
                FileSure turns company filing records into a readable, traceable story. Each record
                is checked for missing fields, converted to whole rupees, grouped by Indian
                financial year (April–March), checked for duplicates, revisions, missing years, and
                unusual jumps, and linked back to its original filing ID.
              </p>
            </div>

            <div className="colophon__col">
              <h2 className="colophon__heading">Limitations &amp; disclaimer</h2>
              <p className="colophon__text">
                {dataSource.kind === 'sample'
                  ? 'The default company and every figure are made up for demonstration — they do not represent a real company or official MCA filing. '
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
            <span>
              Processed locally in your browser · No server upload · No database
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
