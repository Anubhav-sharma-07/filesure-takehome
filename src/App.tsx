import { useCallback, useMemo, useState } from 'react';
import sampleData from './data/filings.json';
import { buildStory } from './lib/buildStory.ts';
import type { StoryModel } from './lib/types.ts';
import type { DataSource } from './lib/inputHandler.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { CompanyStory } from './pages/CompanyStory.tsx';

export function App() {
  const sampleStory = useMemo(() => buildStory(sampleData), []);
  const [story, setStory] = useState<StoryModel>(sampleStory);
  const [dataSource, setDataSource] = useState<DataSource>({ kind: 'sample' });

  const handleStoryLoaded = useCallback((nextStory: StoryModel, source: DataSource) => {
    setStory(nextStory);
    setDataSource(source);
  }, []);

  const handleResetSample = useCallback(() => {
    setStory(sampleStory);
    setDataSource({ kind: 'sample' });
  }, [sampleStory]);

  return (
    <ErrorBoundary onReset={handleResetSample}>
      <CompanyStory
        story={story}
        dataSource={dataSource}
        onStoryLoaded={handleStoryLoaded}
        onResetSample={handleResetSample}
      />
    </ErrorBoundary>
  );
}

export default App;
