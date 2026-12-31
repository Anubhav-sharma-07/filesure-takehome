import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileJson,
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

export function FileUpload({ dataSource, onStoryLoaded, onResetSample }: FileUploadProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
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

    // Guard file type and size BEFORE reading file contents into browser memory.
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
          skipped > 0 ? ` ${skipped} invalid record(s) were skipped (see Data quality).` : '';
        setSuccessMessage(
          `Analyzed "${file.name}" (${result.story.summary.totalFilingsRead} filings read).${skippedNote}`,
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
      // Allow re-selecting the same file after fixing it.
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
        skipped > 0 ? ` ${skipped} invalid record(s) were skipped (see Data quality).` : '';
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
    setSelectedFile(null);
    setPastedText('');
    setError(null);
    setSuccessMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onResetSample();
  };

  return (
    <section id="load-filings" className="section-card" aria-labelledby="upload-heading">
      <div className="section-header">
        <h2 id="upload-heading" className="section-title">
          Load your own filings
        </h2>
        <p className="section-subtitle">
          Upload a <code>.json</code> file (max 2 MB) or paste filing JSON directly. Everything is
          validated and analyzed locally in your browser — nothing is sent to a server.
        </p>
      </div>

      <div className="upload-grid">
        <div
          className={`upload-panel upload-dropzone ${isDragging ? 'upload-dropzone--active' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="upload-panel__header">
            <FileJson size={18} className="chart-placeholder__icon" aria-hidden="true" />
            <h3 className="upload-panel__title">Upload JSON file</h3>
          </div>
          <p className="upload-panel__desc">
            Drag and drop a <code>.json</code> file here, or choose one (max 2 MB). If validation
            fails, the currently displayed story stays intact.
          </p>
          <div className="upload-panel__actions">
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
                <Upload size={16} aria-hidden="true" />
                {isProcessing ? 'Analyzing…' : 'Choose JSON file'}
              </label>
            </div>
            <button
              type="button"
              className="btn"
              onClick={handleReset}
              disabled={dataSource.kind === 'sample' && !selectedFile && !pastedText && !error}
            >
              <RotateCcw size={16} aria-hidden="true" />
              Reset to sample
            </button>
          </div>
          {selectedFile && (
            <p className="overview-item__hint">
              Selected: <strong>{selectedFile.name}</strong> ({formatFileSize(selectedFile.size)})
            </p>
          )}
        </div>

        <form className="upload-panel" onSubmit={handlePasteSubmit} noValidate>
          <div className="upload-panel__header">
            <h3 className="upload-panel__title">Paste JSON</h3>
          </div>
          <label htmlFor="filings-json-textarea" className="sr-only">
            Paste company filings JSON
          </label>
          <textarea
            id="filings-json-textarea"
            className="json-textarea"
            rows={7}
            placeholder='{ "company": "Example Pvt Ltd", "filings": [ ... ] }'
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            spellCheck={false}
          />
          <div className="upload-panel__actions">
            <button type="submit" className="btn btn--primary" disabled={isProcessing}>
              {isProcessing ? 'Analyzing…' : 'Analyze JSON'}
            </button>
            <button type="button" className="btn" onClick={handleLoadExample}>
              Load example format
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="feedback-banner feedback-banner--error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>Could not load filings:</strong> {error.message}
            {error.filingId && <span> (Filing ID: {error.filingId})</span>}
            <div className="feedback-banner__hint">How to fix: {error.hint}</div>
            <div className="feedback-banner__hint">
              The previous valid company story is still shown above.
            </div>
          </div>
        </div>
      )}

      {successMessage && (
        <div className="feedback-banner feedback-banner--success" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <div>
            <strong>Updated:</strong> {successMessage}
          </div>
        </div>
      )}

      <details className="disclosure" style={{ marginTop: 'var(--space-4)' }}>
        <summary className="disclosure__summary">
          <span>View expected JSON format</span>
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <div className="disclosure__body">
          <pre className="code-preview">{FORMAT_EXAMPLE_JSON}</pre>
        </div>
      </details>
    </section>
  );
}
