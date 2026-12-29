import { describe, it, expect } from 'vitest';
import { validateInput, parseStrictDate, parseFinancialYear } from '../lib/validate.ts';

describe('validate.ts', () => {
  it('rejects empty string, whitespace, malformed JSON, wrong root shape, and empty filings', () => {
    expect(validateInput('').ok).toBe(false);
    expect(validateInput('   ').ok).toBe(false);
    expect(validateInput('{bad json').ok).toBe(false);
    expect(validateInput([]).ok).toBe(false);
    expect(validateInput(null).ok).toBe(false);
    expect(validateInput({ company: 'No Filings' }).ok).toBe(false);
    expect(validateInput({ company: 'Empty', filings: [] }).ok).toBe(false);
  });

  it('validates strict calendar dates in YYYY-MM-DD and DD/MM/YYYY', () => {
    expect(parseStrictDate('2024-02-29')?.iso).toBe('2024-02-29');
    expect(parseStrictDate('29/10/2019')?.iso).toBe('2019-10-29');
    expect(parseStrictDate('2023-02-29')).toBeNull();
    expect(parseStrictDate('31/04/2021')).toBeNull();
    expect(parseStrictDate('2021/10/29')).toBeNull();
    expect(parseStrictDate('not-a-date')).toBeNull();
  });

  it('validates consecutive Indian financial years', () => {
    expect(parseFinancialYear('2023-24')?.fy).toBe('2023-24');
    expect(parseFinancialYear('1999-00')?.fy).toBe('1999-00');
    expect(parseFinancialYear('2023-25')).toBeNull();
    expect(parseFinancialYear('2023-22')).toBeNull();
    expect(parseFinancialYear('FY24')).toBeNull();
  });

  it('handles mixed valid and invalid records without crashing and returns hints', () => {
    const res = validateInput({
      company: 'Mixed Ltd',
      filings: [
        { id: 'OK1', form: 'Accounts', filed: '2024-10-20', financial_year: '2023-24', unit: 'lakhs', revenue: 100, profit: 10 },
        { id: 'BAD_UNIT', form: 'Accounts', filed: '2024-10-20', financial_year: '2023-24', unit: 'millions', revenue: 10, profit: 1 },
        { id: 'BAD_DATE', form: 'Accounts', filed: '2023-02-29', financial_year: '2022-23', unit: 'lakhs', revenue: 10, profit: 1 },
        { id: 'BAD_NUM', form: 'Accounts', filed: '2024-10-20', financial_year: '2023-24', unit: 'lakhs', revenue: 'abc', profit: 1 },
        { form: 'Accounts', filed: '2024-10-20', financial_year: '2023-24', unit: 'lakhs', revenue: 10, profit: 1 },
        { id: 'UNK1', form: 'Custom form', filed: '2024-10-25' },
      ],
    });

    expect(res.ok).toBe(true);
    expect(res.validEntries).toHaveLength(2);
    expect(res.validEntries[1].isUnknownForm).toBe(true);
    expect(res.errors).toHaveLength(4);
    expect(res.errors[0].filingId).toBe('BAD_UNIT');
    expect(res.errors[0].hint.length).toBeGreaterThan(5);
  });

  it('accepts a JSON string and never mutates the source object', () => {
    const source = {
      company: 'Immutable Co',
      filings: [
        { id: 'I1', form: 'Accounts', filed: '29/10/2023', financial_year: '2022-23', unit: ' LAKHS ', revenue: 25, profit: 2 },
      ],
    };
    const snapshot = JSON.stringify(source);
    const res = validateInput(source);
    expect(res.ok).toBe(true);
    expect(JSON.stringify(source)).toBe(snapshot);

    const fromStr = validateInput(snapshot);
    expect(fromStr.ok).toBe(true);
    expect(fromStr.validEntries).toHaveLength(1);
  });

  it('rejects oversized input strings (> 2 MB) and excessive filing counts (> 5000)', () => {
    const hugeString = ' '.repeat(2 * 1024 * 1024 + 10);
    const sizeRes = validateInput(hugeString);
    expect(sizeRes.ok).toBe(false);
    expect(sizeRes.fatalError?.message).toContain('2 MB');

    const manyFilings = Array.from({ length: 5001 }, (_, i) => ({
      id: `F${i}`,
      form: 'Director joined',
      filed: '2024-05-01',
      name: `Person ${i}`,
    }));
    const countRes = validateInput({ company: 'Huge Corp', filings: manyFilings });
    expect(countRes.ok).toBe(false);
    expect(countRes.fatalError?.message).toContain('5000');
  });
});
