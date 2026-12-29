import { describe, it, expect } from 'vitest';
import { validateInput } from '../lib/validate.ts';
import { convertToWholeInr, getIndianFinancialYearFromIso, normalizeFilings } from '../lib/normalize.ts';

describe('normalize.ts', () => {
  it('converts mixed units to exact whole INR with Math.round safety', () => {
    expect(convertToWholeInr(1840000, 'rupees')).toBe(1840000);
    expect(convertToWholeInr(96.4, 'lakhs')).toBe(9640000);
    expect(convertToWholeInr(1.15, 'lakhs')).toBe(115000);
    expect(convertToWholeInr(6.38, 'crores')).toBe(63800000);
    expect(convertToWholeInr(8.91, 'lakhs')).toBe(891000);
    expect(convertToWholeInr(0.77, 'lakhs')).toBe(77000);
  });

  it('maps dates accurately to Indian FY (April to March)', () => {
    expect(getIndianFinancialYearFromIso('2020-03-31')).toBe('2019-20');
    expect(getIndianFinancialYearFromIso('2020-04-01')).toBe('2020-21');
    expect(getIndianFinancialYearFromIso('2016-07-11')).toBe('2016-17');
  });

  it('preserves raw values, units, and canonicalizes whitespace without mutating input', () => {
    const input = {
      company: 'Norm Test',
      filings: [
        { id: 'N1', form: 'Accounts', filed: '29/10/2023', financial_year: '2022-23', unit: 'Lakhs', revenue: 12.5, profit: -1.25, note: '  Revised   copy ' },
      ],
    };
    const before = JSON.stringify(input);
    const val = validateInput(input);
    const norm = normalizeFilings(val.validEntries);

    expect(norm).toHaveLength(1);
    const acc = norm[0];
    expect(acc.form).toBe('Accounts');
    if (!acc.isUnknownForm && acc.form === 'Accounts') {
      expect(acc.filed).toBe('2023-10-29');
      expect(acc.filedRaw).toBe('29/10/2023');
      expect(acc.unit).toBe('lakhs');
      expect(acc.rawRevenue).toBe(12.5);
      expect(acc.revenueInr).toBe(1250000);
      expect(acc.profitInr).toBe(-125000);
      expect(acc.note).toBe('Revised copy');
      expect(acc.isMarkedRevised).toBe(true);
    }
    expect(JSON.stringify(input)).toBe(before);
  });
});
