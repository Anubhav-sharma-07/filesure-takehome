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
import { MAX_FILINGS_COUNT } from '../lib/validate.ts';
import { pluralize } from '../lib/displayFormat.ts';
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

    if (!isSupportedJsonFile({ name: file.name, size: file.size, type: file.type })) {
      setError({
        recordIndex: -1,
        filingId: null,
        field: 'file',
        message: `Unsupported file type for "${file.name}". Only .json files are accepted.`,
        hint: 'Choose a file ending in .json containing your company filings.',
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
        hint: 'Use a file that is 2 MB or smaller and try again.',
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
          skipped > 0
            ? ` ${pluralize(skipped, 'invalid record')} skipped (see Data problems).`
            : '';
        setSuccessMessage(
          `Loaded "${file.name}" (${formatFileSize(file.size)}, ${pluralize(result.story.summary.totalFilingsRead, 'record')}).${skippedNote}`,
        );
      }
    } catch {
      setError({
        recordIndex: -1,
        filingId: null,
        field: 'file',
        message: `Could not read "${file.name}".`,
        hint: 'Check that the file is readable UTF-8 text.',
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
        skipped > 0
          ? ` ${pluralize(skipped, 'invalid record')} skipped (see Data problems).`
          : '';
      setSuccessMessage(
        `Loaded pasted JSON (${pluralize(result.story.summary.totalFilingsRead, 'record')}).${skippedNote}`,
      );
    }

    setIsProcessing(false);
  };

  const handleLoadExample = () => {
    setActiveTab('paste');
    setPastedText(FORMAT_EXAMPLE_JSON);
    setError(null);
    setSuccessMessage(null);
  };

  const handleReset = () => {
    const wasCustom = dataSource.kind !== 'sample';
    setSelectedFile(null);
    setPastedText('');
    setError(null);
    setSuccessMessage(wasCustom ? 'Returned to the illustrative sample file.' : null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onResetSample();
  };

  const canReset = dataSource.kind !== 'sample' || Boolean(selectedFile || pastedText || error);
  const activeDatasetLabel =
    dataSource.kind === 'sample'
      ? 'Illustrative sample dataset'
      : dataSource.kind === 'file'
        ? `${dataSource.name} (${formatFileSize(dataSource.size)})`
        : 'Pasted JSON text';

  return (
    <section id="load-filings" className="ed-chapter" aria-labelledby="upload-heading">
      <div className="ed-chapter__header">
        <span className="brief-eyebrow">04 / Data workspace</span>
        <h2 id="upload-heading" className="section-title">
          Try another company file
        </h2>
        <p className="section-subtitle">
          Upload a JSON file or paste filing records to generate the same executive summary,
          charts, chronology, and audit ledger for another company.
        </p>
      </div>

      <div className="up-grid">
        {/* Column A — Upload and analysis */}
        <div className="up-main">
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
                    ? 'Drop your JSON file here'
                    : isProcessing
                      ? 'Reading your file…'
                      : 'Drag and drop a .json file here'}
                </p>
                <p className="up-dropzone__meta">
                  Or browse from your device · up to 2 MB and 5,000 records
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
                    {isProcessing ? 'Reading…' : 'Choose JSON file'}
                  </label>
                </div>
                <button type="button" className="btn" onClick={handleLoadExample}>
                  Load example
                </button>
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
                Company filing records (JSON)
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
                  {isProcessing ? 'Reading…' : 'Analyze JSON'}
                </button>
                <button type="button" className="btn" onClick={handleLoadExample}>
                  Load example
                </button>
                <button type="button" className="btn" onClick={handleReset} disabled={!canReset}>
                  <RotateCcw size={15} aria-hidden="true" />
                  Reset to sample
                </button>
              </div>
            </form>
          )}

          {error && (
            <div className="feedback-banner feedback-banner--error" role="alert">
              <AlertTriangle size={17} aria-hidden="true" />
              <div>
                <strong>Could not read input:</strong> {error.message}
                {error.filingId && (
                  <>
                    {' '}
                    <span className="filing-ref">{error.filingId}</span>
                  </>
                )}
                <div className="feedback-banner__hint">How to fix: {error.hint}</div>
                <div className="feedback-banner__hint">
                  The previous valid report stays on screen above.
                </div>
              </div>
            </div>
          )}

          {successMessage && (
            <div className="feedback-banner feedback-banner--success" role="status">
              <CheckCircle2 size={17} aria-hidden="true" />
              <div>
                <strong>Report updated:</strong> {successMessage}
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

        {/* Column B — Guidance and transparency */}
        <aside className="up-guide" aria-label="Upload limits and privacy">
          <div className="up-guide__block">
            <p className="up-guide__heading">Currently showing</p>
            <p className="up-guide__active tabular-nums">{activeDatasetLabel}</p>
          </div>

          <div className="up-guide__block">
            <p className="up-guide__heading">Format &amp; limits</p>
            <dl className="up-specs">
              <div>
                <dt>Format</dt>
                <dd>.json file or pasted JSON</dd>
              </div>
              <div>
                <dt>Max size</dt>
                <dd className="tabular-nums">{formatFileSize(MAX_UPLOAD_BYTES)}</dd>
              </div>
              <div>
                <dt>Max records</dt>
                <dd className="tabular-nums">{MAX_FILINGS_COUNT.toLocaleString('en-IN')} filings</dd>
              </div>
              <div>
                <dt>Required keys</dt>
                <dd>
                  <code>company</code> + <code>filings</code> array
                </dd>
              </div>
            </dl>
          </div>

          <div className="up-guide__block">
            <p className="up-guide__heading">What happens next</p>
            <ul className="up-steps">
              <li>
                Valid filings immediately update the executive summary, both charts, chronology,
                and audit ledger above.
              </li>
              <li>
                If a file is unreadable, oversized, or malformed, the current valid report remains
                on screen with a plain-English error.
              </li>
            </ul>
          </div>

          <div className="up-privacy-box">
            <Lock size={14} aria-hidden="true" />
            <p>
              <strong>Local processing:</strong> Files and pasted text are read in browser memory
              for this session only. This app makes no upload request to a FileSure server and
              does not save your records to browser storage; refreshing restores the sample file.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
