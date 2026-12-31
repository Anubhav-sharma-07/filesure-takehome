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
      <Header
        companyName={story.company.name}
        note={story.company.note}
        dataSource={dataSource}
      />
      <main id="main-content" className="container page-main">
        <Verdict verdict={story.summary.verdict} />
        <FinancialHighlights summary={story.summary} years={story.years} />
        <CompanyOverview story={story} />
        <Suspense
          fallback={
            <section className="section-card" aria-label="Loading financial charts">
              <div className="section-header">
                <h2 className="section-title">Revenue and profit trends</h2>
                <p className="section-subtitle">Loading interactive charts…</p>
              </div>
            </section>
          }
        >
          <ChartSection years={story.years} />
        </Suspense>
        <Timeline years={story.years} />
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
      <footer className="site-footer">
        <div className="container">
          Built with FileSure data engine · Processed locally in your browser ·{' '}
          {story.company.note ?? 'Sample data for demonstration.'}
        </div>
      </footer>
    </>
  );
}
