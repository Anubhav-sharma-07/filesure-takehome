import type { MoneyUnit, NormalizedFiling, ValidatedFilingEntry } from './types.ts';
import { parseFinancialYear, parseStrictDate, UNIT_FACTORS } from './validate.ts';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatFinancialYear(startYear: number): string {
  return `${startYear}-${pad2((startYear + 1) % 100)}`;
}

export function getIndianFinancialYearFromIso(isoDate: string): string {
  const parsed = parseStrictDate(isoDate);
  if (!parsed) {
    throw new Error(`Invalid ISO date for financial year calculation: ${isoDate}`);
  }
  const startYear = parsed.month >= 4 ? parsed.year : parsed.year - 1;
  return formatFinancialYear(startYear);
}

export function convertToWholeInr(value: number, unit: MoneyUnit): number {
  const factor = UNIT_FACTORS[unit];
  return Math.round(value * factor);
}

export function daysBetweenIso(isoA: string, isoB: string): number {
  const a = parseStrictDate(isoA);
  const b = parseStrictDate(isoB);
  if (!a || !b) {
    throw new Error(`Invalid ISO date comparison: ${isoA}, ${isoB}`);
  }
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / (24 * 60 * 60 * 1000));
}

export function listFinancialYearRange(startFy: string, endFy: string): string[] {
  const s = parseFinancialYear(startFy);
  const e = parseFinancialYear(endFy);
  if (!s || !e || s.startYear > e.startYear) return [];
  const out: string[] = [];
  for (let y = s.startYear; y <= e.startYear; y += 1) {
    out.push(formatFinancialYear(y));
  }
  return out;
}

function canonicalString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/\s+/g, ' ');
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Normalize validated entries into canonical whole-INR and ISO-date structures.
 * Never mutates the source records.
 */
export function normalizeFilings(entries: readonly ValidatedFilingEntry[]): NormalizedFiling[] {
  return entries.map((entry) => {
    const parsedDate = parseStrictDate(entry.filedRaw);
    if (!parsedDate) {
      throw new Error(`Unexpected invalid date after validation on filing ${entry.id}`);
    }

    const note = canonicalString(entry.raw.note);
    const eventFinancialYear = getIndianFinancialYearFromIso(parsedDate.iso);

    const base = {
      id: entry.id.trim(),
      form: entry.form.trim(),
      filed: parsedDate.iso,
      filedRaw: entry.filedRaw.trim(),
      dateFormat: parsedDate.format,
      financialYear: null as string | null,
      eventFinancialYear,
      note,
      recordIndex: entry.recordIndex,
      raw: entry.raw,
    };

    if (entry.isUnknownForm) {
      const fyMaybe = parseFinancialYear(entry.raw.financial_year);
      return {
        ...base,
        financialYear: fyMaybe ? fyMaybe.fy : null,
        isUnknownForm: true,
      };
    }

    switch (entry.form) {
      case 'Incorporation': {
        const directors = (entry.raw.directors as string[]).map((d) => d.trim().replace(/\s+/g, ' '));
        const capitalRaw = entry.raw.capital_inr as number;
        return {
          ...base,
          form: 'Incorporation',
          isUnknownForm: false,
          directors,
          capitalRaw,
          capitalInr: Math.round(capitalRaw),
        };
      }
      case 'Accounts': {
        const fy = parseFinancialYear(entry.raw.financial_year)!.fy;
        const unit = (entry.raw.unit as string).trim().toLowerCase() as MoneyUnit;
        const rawRevenue = entry.raw.revenue as number;
        const rawProfit = entry.raw.profit as number;
        return {
          ...base,
          form: 'Accounts',
          isUnknownForm: false,
          financialYear: fy,
          unit,
          rawRevenue,
          rawProfit,
          revenueInr: convertToWholeInr(rawRevenue, unit),
          profitInr: convertToWholeInr(rawProfit, unit),
          isMarkedRevised: note ? /revised/i.test(note) : false,
        };
      }
      case 'Annual return': {
        const fy = parseFinancialYear(entry.raw.financial_year)!.fy;
        return {
          ...base,
          form: 'Annual return',
          isUnknownForm: false,
          financialYear: fy,
          shareholders: entry.raw.shareholders as number,
        };
      }
      case 'Share allotment': {
        const raisedRaw = entry.raw.raised_inr as number;
        return {
          ...base,
          form: 'Share allotment',
          isUnknownForm: false,
          shares: entry.raw.shares as number,
          raisedRaw,
          raisedInr: Math.round(raisedRaw),
        };
      }
      case 'Loan registered':
      case 'Loan repaid': {
        const amountRaw = entry.raw.amount_inr as number;
        return {
          ...base,
          form: entry.form,
          isUnknownForm: false,
          lender: (entry.raw.lender as string).trim().replace(/\s+/g, ' '),
          amountRaw,
          amountInr: Math.round(amountRaw),
        };
      }
      case 'Director joined':
      case 'Director left': {
        return {
          ...base,
          form: entry.form,
          isUnknownForm: false,
          name: (entry.raw.name as string).trim().replace(/\s+/g, ' '),
        };
      }
      default:
        return {
          ...base,
          isUnknownForm: true,
        };
    }
  });
}
