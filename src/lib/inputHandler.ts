import type { StoryModel, ValidationError } from './types.ts';
import { buildStory } from './buildStory.ts';
import { MAX_INPUT_BYTES } from './validate.ts';

export const MAX_UPLOAD_BYTES = MAX_INPUT_BYTES; // 2 MB

export interface FileMeta {
  name: string;
  size: number;
  type?: string;
}

export interface InputProcessResult {
  ok: boolean;
  story: StoryModel | null;
  error: ValidationError | null;
}

export type DataSource =
  | { kind: 'sample' }
  | { kind: 'file'; name: string; size: number }
  | { kind: 'paste' };

export const FORMAT_EXAMPLE_JSON = JSON.stringify(
  {
    note: 'Synthetic example data.',
    company: 'Example Packaging Private Limited',
    filings: [
      {
        id: 'E1001',
        form: 'Incorporation',
        filed: '2021-06-15',
        financial_year: null,
        directors: ['Asha Verma'],
        capital_inr: 100000,
      },
      {
        id: 'E1002',
        form: 'Accounts',
        filed: '2022-10-20',
        financial_year: '2021-22',
        unit: 'lakhs',
        revenue: 85.4,
        profit: 6.2,
      },
    ],
  },
  null,
  2,
);

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isSupportedJsonFile(file: FileMeta): boolean {
  const lowerName = file.name.trim().toLowerCase();
  if (lowerName.endsWith('.json')) return true;
  if (file.type && file.type.toLowerCase() === 'application/json') return true;
  return false;
}

export function analyzeFileContent(file: FileMeta, content: string): InputProcessResult {
  if (!isSupportedJsonFile(file)) {
    return {
      ok: false,
      story: null,
      error: {
        recordIndex: -1,
        filingId: null,
        field: 'file',
        message: `Unsupported file type for "${file.name}". Only .json files are accepted.`,
        hint: 'Choose a file ending in .json containing your company filings object.',
      },
    };
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      story: null,
      error: {
        recordIndex: -1,
        filingId: null,
        field: 'file',
        message: `File "${file.name}" is ${formatFileSize(file.size)}, which exceeds the 2 MB limit.`,
        hint: 'Reduce the file size to 2 MB or less and upload again.',
      },
    };
  }

  return analyzePastedJson(content);
}

export function analyzePastedJson(text: string): InputProcessResult {
  if (text.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      story: null,
      error: {
        recordIndex: -1,
        filingId: null,
        field: 'input',
        message: 'The pasted JSON exceeds the maximum allowed size of 2 MB.',
        hint: 'Shorten the pasted JSON or split it into smaller datasets.',
      },
    };
  }

  const story = buildStory(text);
  if (!story.ok) {
    return {
      ok: false,
      story: null,
      error: story.fatalError ?? {
        recordIndex: -1,
        filingId: null,
        field: 'input',
        message: 'The filings data could not be analyzed.',
        hint: 'Check that the input is a valid JSON object with a non-empty "filings" array.',
      },
    };
  }

  return {
    ok: true,
    story,
    error: null,
  };
}
