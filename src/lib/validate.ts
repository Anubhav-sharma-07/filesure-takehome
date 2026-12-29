import { z } from 'zod';
import type {
  KnownFilingForm,
  MoneyUnit,
  ParsedDate,
  RawFilingBase,
  ValidatedFilingEntry,
  ValidationError,
  ValidationResult,
} from './types.ts';

export const MAX_INPUT_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_FILINGS_COUNT = 5_000;

export const UNIT_FACTORS: Readonly<Record<MoneyUnit, number>> = Object.freeze({
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
});

export const KNOWN_FORMS: ReadonlySet<KnownFilingForm> = new Set<KnownFilingForm>([
  'Incorporation',
  'Accounts',
  'Annual return',
  'Share allotment',
  'Loan registered',
  'Loan repaid',
  'Director joined',
  'Director left',
]);

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_DATE_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const FY_RE = /^(\d{4})-(\d{2})$/;

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function parseStrictDate(value: unknown): ParsedDate | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();

  const isoMatch = ISO_DATE_RE.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    return { iso: `${year}-${pad2(month)}-${pad2(day)}`, format: 'YYYY-MM-DD', year, month, day };
  }

  const dmyMatch = DMY_DATE_RE.exec(trimmed);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    return { iso: `${year}-${pad2(month)}-${pad2(day)}`, format: 'DD/MM/YYYY', year, month, day };
  }

  return null;
}

export function parseFinancialYear(
  value: unknown,
): { fy: string; startYear: number; endYear: number } | null {
  if (typeof value !== 'string') return null;
  const match = FY_RE.exec(value.trim());
  if (!match) return null;
  const startYear = Number(match[1]);
  const endShort = Number(match[2]);
  if (endShort !== (startYear + 1) % 100) return null;
  return { fy: `${startYear}-${pad2(endShort)}`, startYear, endYear: startYear + 1 };
}

const nonEmptyString = z.string().trim().min(1);
const finiteNumber = z.number().finite();

const baseSchema = z.object({
  id: nonEmptyString,
  form: nonEmptyString,
  filed: z.string().refine((s) => parseStrictDate(s) !== null, {
    message: 'Invalid calendar date. Use YYYY-MM-DD or DD/MM/YYYY.',
  }),
});

const unitSchema = z
  .string()
  .trim()
  .transform((v) => v.toLowerCase())
  .refine((v): v is MoneyUnit => Object.prototype.hasOwnProperty.call(UNIT_FACTORS, v), {
    message: 'Unit must be "rupees", "lakhs", or "crores".',
  });

const fySchema = z.string().refine((v) => parseFinancialYear(v) !== null, {
  message: 'Financial year must be "YYYY-YY" with consecutive years (e.g. "2023-24").',
});

const formSchemas: Record<KnownFilingForm, z.ZodTypeAny> = {
  Incorporation: baseSchema.extend({
    directors: z.array(nonEmptyString).min(1),
    capital_inr: finiteNumber.nonnegative(),
  }),
  Accounts: baseSchema.extend({
    financial_year: fySchema,
    unit: unitSchema,
    revenue: finiteNumber,
    profit: finiteNumber,
  }),
  'Annual return': baseSchema.extend({
    financial_year: fySchema,
    shareholders: finiteNumber.int().nonnegative(),
  }),
  'Share allotment': baseSchema.extend({
    shares: finiteNumber.int().positive(),
    raised_inr: finiteNumber.nonnegative(),
  }),
  'Loan registered': baseSchema.extend({
    lender: nonEmptyString,
    amount_inr: finiteNumber.positive(),
  }),
  'Loan repaid': baseSchema.extend({
    lender: nonEmptyString,
    amount_inr: finiteNumber.positive(),
  }),
  'Director joined': baseSchema.extend({
    name: nonEmptyString,
  }),
  'Director left': baseSchema.extend({
    name: nonEmptyString,
  }),
};

function hintForField(field: string): string {
  switch (field) {
    case 'id':
      return 'Provide a non-empty string "id" for every filing.';
    case 'form':
      return 'Provide a non-empty "form" name such as "Accounts" or "Annual return".';
    case 'filed':
      return 'Use a valid calendar date in YYYY-MM-DD or DD/MM/YYYY format.';
    case 'financial_year':
      return 'Use consecutive Indian financial year format "YYYY-YY", e.g. "2023-24".';
    case 'unit':
      return 'Set "unit" to "rupees", "lakhs", or "crores".';
    case 'revenue':
    case 'profit':
      return 'Provide a finite number (negative values are allowed for loss).';
    case 'shareholders':
      return 'Provide a non-negative whole number.';
    case 'shares':
      return 'Provide a positive whole number.';
    case 'capital_inr':
    case 'raised_inr':
      return 'Provide a non-negative number in INR.';
    case 'amount_inr':
      return 'Provide a positive number in INR.';
    case 'directors':
      return 'Provide an array containing at least one non-empty director name.';
    case 'lender':
    case 'name':
      return 'Provide a non-empty string.';
    default:
      return 'Check that this field has the expected type and value.';
  }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Shallow-clone record safely so caller input is never mutated.
 */
function cloneRawRecord(record: Record<string, unknown>): RawFilingBase {
  return Object.freeze({ ...record }) as RawFilingBase;
}

export function validateInput(input: unknown): ValidationResult {
  let parsed: unknown = input;

  if (typeof input === 'string') {
    const byteLength = new TextEncoder().encode(input).length;
    if (byteLength > MAX_INPUT_BYTES) {
      return {
        ok: false,
        fatalError: {
          recordIndex: -1,
          filingId: null,
          field: 'root',
          message: `Input exceeds the maximum allowed size of 2 MB.`,
          hint: 'Split or trim the filings JSON file so it is 2 MB or smaller.',
        },
        company: 'Unnamed Company',
        note: null,
        validEntries: [],
        errors: [],
        totalInputCount: 0,
      };
    }
    if (input.trim().length === 0) {
      return {
        ok: false,
        fatalError: {
          recordIndex: -1,
          filingId: null,
          field: 'root',
          message: 'Input string is empty.',
          hint: 'Paste valid JSON or upload a .json filings file.',
        },
        company: 'Unnamed Company',
        note: null,
        validEntries: [],
        errors: [],
        totalInputCount: 0,
      };
    }
    try {
      parsed = JSON.parse(input);
    } catch {
      return {
        ok: false,
        fatalError: {
          recordIndex: -1,
          filingId: null,
          field: 'root',
          message: 'Input is malformed JSON and could not be parsed.',
          hint: 'Check for missing commas, quotes, or brackets.',
        },
        company: 'Unnamed Company',
        note: null,
        validEntries: [],
        errors: [],
        totalInputCount: 0,
      };
    }
  }

  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      fatalError: {
        recordIndex: -1,
        filingId: null,
        field: 'root',
        message: 'Root JSON must be an object containing a "filings" array.',
        hint: 'Format as { "company": "Example Pvt Ltd", "filings": [ ... ] }.',
      },
      company: 'Unnamed Company',
      note: null,
      validEntries: [],
      errors: [],
      totalInputCount: 0,
    };
  }

  const company =
    typeof parsed.company === 'string' && parsed.company.trim().length > 0
      ? parsed.company.trim()
      : 'Unnamed Company';
  const note =
    typeof parsed.note === 'string' && parsed.note.trim().length > 0
      ? parsed.note.trim()
      : null;

  if (!Array.isArray(parsed.filings)) {
    return {
      ok: false,
      fatalError: {
        recordIndex: -1,
        filingId: null,
        field: 'filings',
        message: 'Missing or invalid "filings" array.',
        hint: 'Add a "filings" key holding an array of filing objects.',
      },
      company,
      note,
      validEntries: [],
      errors: [],
      totalInputCount: 0,
    };
  }

  if (parsed.filings.length === 0) {
    return {
      ok: false,
      fatalError: {
        recordIndex: -1,
        filingId: null,
        field: 'filings',
        message: 'The "filings" array is empty.',
        hint: 'Provide at least one filing record to build the story.',
      },
      company,
      note,
      validEntries: [],
      errors: [],
      totalInputCount: 0,
    };
  }

  if (parsed.filings.length > MAX_FILINGS_COUNT) {
    return {
      ok: false,
      fatalError: {
        recordIndex: -1,
        filingId: null,
        field: 'filings',
        message: `Too many filing records (${parsed.filings.length}). Maximum supported is ${MAX_FILINGS_COUNT}.`,
        hint: `Reduce the "filings" array to ${MAX_FILINGS_COUNT} records or fewer.`,
      },
      company,
      note,
      validEntries: [],
      errors: [],
      totalInputCount: parsed.filings.length,
    };
  }

  const validEntries: ValidatedFilingEntry[] = [];
  const errors: ValidationError[] = [];

  parsed.filings.forEach((rawItem, recordIndex) => {
    if (!isPlainObject(rawItem)) {
      errors.push({
        recordIndex,
        filingId: null,
        field: 'record',
        message: `Record #${recordIndex + 1} is not a JSON object.`,
        hint: 'Each filing must be an object with id, form, and filed fields.',
      });
      return;
    }

    const candidateId =
      typeof rawItem.id === 'string' && rawItem.id.trim().length > 0
        ? rawItem.id.trim()
        : null;

    const baseCheck = baseSchema.safeParse(rawItem);
    if (!baseCheck.success) {
      const firstIssue = baseCheck.error.issues[0];
      const field = String(firstIssue?.path[0] ?? 'record');
      errors.push({
        recordIndex,
        filingId: candidateId,
        field,
        message: `Record #${recordIndex + 1}${candidateId ? ` (${candidateId})` : ''} has an invalid "${field}": ${firstIssue?.message ?? 'invalid value'}.`,
        hint: hintForField(field),
      });
      return;
    }

    const { id, form, filed } = baseCheck.data;

    if (!KNOWN_FORMS.has(form as KnownFilingForm)) {
      validEntries.push({
        recordIndex,
        raw: cloneRawRecord(rawItem),
        isUnknownForm: true,
        form,
        id,
        filedRaw: filed,
      });
      return;
    }

    const formSchema = formSchemas[form as KnownFilingForm];
    const detailCheck = formSchema.safeParse(rawItem);
    if (!detailCheck.success) {
      const firstIssue = detailCheck.error.issues[0];
      const field = String(firstIssue?.path[0] ?? 'record');
      errors.push({
        recordIndex,
        filingId: id,
        field,
        message: `Filing ${id} (${form}) has an invalid "${field}": ${firstIssue?.message ?? 'invalid value'}.`,
        hint: hintForField(field),
      });
      return;
    }

    validEntries.push({
      recordIndex,
      raw: cloneRawRecord(rawItem),
      isUnknownForm: false,
      form,
      id,
      filedRaw: filed,
    });
  });

  return {
    ok: true,
    fatalError: null,
    company,
    note,
    validEntries,
    errors,
    totalInputCount: parsed.filings.length,
  };
}
