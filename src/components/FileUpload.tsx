import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileJson,
  Lock,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  analyzeFileContent,
  analyzePastedJson,
  FORMAT_EXAMPLE_JSON,
  formatFileSize,
  isSupportedJsonFile,
  MAX_UPLOAD_BYTES,
} from '../lib/inputHandler.ts';
import type { DataSource } from '../lib/inputHandler.ts';
import type { StoryModel, ValidationError } from '../lib/types.ts';

interface FileUploadProps {
  dataSource: DataSource;
  onStoryLoaded: (story: StoryModel, source: DataSource) => void;
  onResetSample: () => void;
}

type InputTab = 'upload' | 'paste';

export function FileUpload({ dataSource, onStoryLoaded, onResetSample }: FileUploadProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<InputTab>('upload');
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number } | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<ValidationError | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const processSelectedFile = async (file: File) => {
    setSelectedFile({ name: file.name, size: file.size });
    setError(null);
    setSuccessMessage(null);

    // Guard file type and size BEFORE reading contents into browser memory.
    if (!isSupportedJsonFile({ name: file.name, size: file.size, type: file.type })) {
      setError({
        recordIndex: -1,
        filingId: null,
        field: 'file',
        message: `Unsupported file type for "${file.name}". Only .json files are accepted.`,
        hint: 'Choose a file ending in .json containing your company filings object.',
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setError({
        recordIndex: -1,
        filingId: null,
        field: 'file',
        message: `File "${file.name}" is ${formatFileSize(file.size)}, which exceeds the 2 MB limit.`,
        hint: 'Reduce the file size to 2 MB or less and upload again.',
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setIsProcessing(true);

    try {
      const content = await file.text();
      const result = analyzeFileContent(
        { name: file.name, size: file.size, type: file.type },
        content,
      );

      if (!result.ok || !result.story) {
        setError(result.error);
      } else {
        onStoryLoaded(result.story, { kind: 'file', name: file.name, size: file.size });
        const skipped = result.story.summary.skippedRecordsCount;
        const skippedNote =
          skipped > 0 ? ` ${skipped} invalid record(s) were skipped (see Audit ledger).` : '';
        setSuccessMessage(
          `Analyzed "${file.name}" (${formatFileSize(file.size)}, ${result.story.summary.totalFilingsRead} filings read).${skippedNote}`,
        );
      }
    } catch {
      setError({
        recordIndex: -1,
        filingId: null,
        field: 'file',
        message: `Could not read "${file.name}".`,
        hint: 'Check that the file is accessible and encoded as UTF-8 JSON text.',
      });
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    void processSelectedFile(file);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    void processSelectedFile(file);
  };

  const handlePasteSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setIsProcessing(true);

    const result = analyzePastedJson(pastedText);
    if (!result.ok || !result.story) {
      setError(result.error);
    } else {
      onStoryLoaded(result.story, { kind: 'paste' });
      const skipped = result.story.summary.skippedRecordsCount;
      const skippedNote =
        skipped > 0 ? ` ${skipped} invalid record(s) were skipped (see Audit ledger).` : '';
      setSuccessMessage(
        `Analyzed pasted JSON (${result.story.summary.totalFilingsRead} filings read).${skippedNote}`,
      );
    }

    setIsProcessing(false);
  };

  const handleLoadExample = () => {
    setPastedText(FORMAT_EXAMPLE_JSON);
    setError(null);
    setSuccessMessage(null);
  };

  const handleReset = () => {
    const wasCustom = dataSource.kind !== 'sample';
    setSelectedFile(null);
    setPastedText('');
    setError(null);
    setSuccessMessage(wasCustom ? 'Returned to the illustrative sample dataset.' : null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onResetSample();
  };

  const canReset = dataSource.kind !== 'sample' || Boolean(selectedFile || pastedText || error);

  return (
    <section id="load-filings" className="ed-chapter" aria-labelledby="upload-heading">
      <div className="ed-chapter__header">
        <span className="brief-eyebrow">04 / Analyze your own filings</span>
        <h2 id="upload-heading" className="section-title">
          Load a custom JSON dataset
        </h2>
        <p className="section-subtitle">
          Upload a <code>.json</code> file or paste filing records to generate a complete report
          using the same validation and audit pipeline.
        </p>
      </div>

      <div className="up-workspace">
        <div className="up-tabs" role="tablist" aria-label="Input method">
          <button
            type="button"
            role="tab"
            id="tab-upload"
            aria-selected={activeTab === 'upload'}
            aria-controls="panel-upload"
            className={`up-tab ${activeTab === 'upload' ? 'up-tab--active' : ''}`}
            onClick={() => setActiveTab('upload')}
          >
            Upload .json file
          </button>
          <button
            type="button"
            role="tab"
            id="tab-paste"
            aria-selected={activeTab === 'paste'}
            aria-controls="panel-paste"
            className={`up-tab ${activeTab === 'paste' ? 'up-tab--active' : ''}`}
            onClick={() => setActiveTab('paste')}
          >
            Paste JSON
          </button>
        </div>

        {activeTab === 'upload' ? (
          <div
            id="panel-upload"
            role="tabpanel"
            aria-labelledby="tab-upload"
            className={`up-dropzone ${isDragging ? 'up-dropzone--active' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <FileJson size={24} className="up-dropzone__icon" aria-hidden="true" />
            <div className="up-dropzone__copy">
              <p className="up-dropzone__title">
                {isDragging
                  ? 'Drop your JSON file to analyze'
                  : isProcessing
                    ? 'Analyzing filings…'
                    : 'Drag and drop a .json file here'}
              </p>
              <p className="up-dropzone__meta">
                Supported format: JSON · Maximum size: 2 MB · Previous story stays intact on error
              </p>
            </div>

            <div className="up-actions">
              <div className="file-picker-wrap">
                <input
                  ref={fileInputRef}
                  id="filings-file-input"
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="sr-only file-picker-input"
                />
                <label htmlFor="filings-file-input" className="btn btn--primary file-picker-label">
                  <Upload size={15} aria-hidden="true" />
                  {isProcessing ? 'Analyzing…' : 'Choose JSON file'}
                </label>
              </div>
              <button type="button" className="btn" onClick={handleReset} disabled={!canReset}>
                <RotateCcw size={15} aria-hidden="true" />
                Reset to sample
              </button>
            </div>

            {selectedFile && (
              <p className="up-file-chip tabular-nums">
                Selected: <strong>{selectedFile.name}</strong> ({formatFileSize(selectedFile.size)})
              </p>
            )}
          </div>
        ) : (
          <form
            id="panel-paste"
            role="tabpanel"
            aria-labelledby="tab-paste"
            className="up-paste-panel"
            onSubmit={handlePasteSubmit}
            noValidate
          >
            <label htmlFor="filings-json-textarea" className="up-label">
              Filing dataset JSON
            </label>
            <textarea
              id="filings-json-textarea"
              className="json-textarea"
              rows={8}
              placeholder='{ "company": "Example Pvt Ltd", "filings": [ ... ] }'
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              spellCheck={false}
            />
            <div className="up-actions">
              <button type="submit" className="btn btn--primary" disabled={isProcessing}>
                {isProcessing ? 'Analyzing…' : 'Analyze JSON'}
              </button>
              <button type="button" className="btn" onClick={handleLoadExample}>
                Load example format
              </button>
              <button type="button" className="btn" onClick={handleReset} disabled={!canReset}>
                <RotateCcw size={15} aria-hidden="true" />
                Reset to sample
              </button>
            </div>
          </form>
        )}

        <div className="up-privacy-note">
          <Lock size={13} aria-hidden="true" />
          <span>
            Processed locally in your browser using <code>buildStory()</code> and Zod validation.
            No files are uploaded to a server or stored in a database.
          </span>
        </div>

        {error && (
          <div className="feedback-banner feedback-banner--error" role="alert">
            <AlertTriangle size={17} aria-hidden="true" />
            <div>
              <strong>Could not load filings:</strong> {error.message}
              {error.filingId && (
                <>
                  {' '}
                  <span className="filing-ref">{error.filingId}</span>
                </>
              )}
              <div className="feedback-banner__hint">How to fix: {error.hint}</div>
              <div className="feedback-banner__hint">
                The previous valid company story remains displayed above.
              </div>
            </div>
          </div>
        )}

        {successMessage && (
          <div className="feedback-banner feedback-banner--success" role="status">
            <CheckCircle2 size={17} aria-hidden="true" />
            <div>
              <strong>Updated:</strong> {successMessage}
            </div>
          </div>
        )}

        <details className="tl-disclosure up-format-disclosure">
          <summary className="tl-disclosure__summary">
            <span>View expected JSON format</span>
            <ChevronDown size={15} aria-hidden="true" />
          </summary>
          <div className="tl-disclosure__body">
            <pre className="code-preview">{FORMAT_EXAMPLE_JSON}</pre>
          </div>
        </details>
      </div>
    </section>
  );
}
