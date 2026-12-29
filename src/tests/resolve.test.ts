import { describe, it, expect } from 'vitest';
import { validateInput } from '../lib/validate.ts';
import { normalizeFilings } from '../lib/normalize.ts';
import { resolveFilings } from '../lib/resolve.ts';

function runResolve(input: unknown) {
  const v = validateInput(input);
  const n = normalizeFilings(v.validEntries);
  return resolveFilings(n, v.errors);
}

describe('resolve.ts', () => {
  it('deduplicates identical records even when date formats differ', () => {
    const res = runResolve({
      company: 'Dup Co',
      filings: [
        { id: 'S1081', form: 'Accounts', filed: '29/10/2019', financial_year: '2018-19', unit: 'lakhs', revenue: 214.7, profit: 18.2 },
        { id: 'S1081', form: 'Accounts', filed: '2019-10-29', financial_year: '2018-19', unit: 'lakhs', revenue: 214.7, profit: 18.2 },
      ],
    });

    expect(res.filings).toHaveLength(1);
    expect(res.conflictHistory).toHaveLength(0);
    expect(res.issues.some((i) => i.code === 'DUPLICATE_IDENTICAL')).toBe(true);
  });

  it('preserves both conflicting records in conflictHistory and warns', () => {
    const res = runResolve({
      company: 'Conflict Co',
      filings: [
        { id: 'C1', form: 'Accounts', filed: '2023-10-20', financial_year: '2022-23', unit: 'lakhs', revenue: 50, profit: 5 },
        { id: 'C1', form: 'Accounts', filed: '2023-10-20', financial_year: '2022-23', unit: 'lakhs', revenue: 60, profit: 6 },
      ],
    });

    expect(res.conflictHistory).toHaveLength(1);
    expect(res.conflictHistory[0].records).toHaveLength(2);
    expect(res.issues.some((i) => i.code === 'DUPLICATE_CONFLICT' && i.severity === 'warning')).toBe(true);
  });

  it('retains all superseded filings for multiple revisions', () => {
    const res = runResolve({
      company: 'Multi Rev Co',
      filings: [
        { id: 'R1', form: 'Accounts', filed: '2023-10-15', financial_year: '2022-23', unit: 'lakhs', revenue: 100, profit: 10 },
        { id: 'R2', form: 'Accounts', filed: '2023-11-10', financial_year: '2022-23', unit: 'lakhs', revenue: 105, profit: 9, note: 'Revised' },
        { id: 'R3', form: 'Accounts', filed: '2023-12-01', financial_year: '2022-23', unit: 'lakhs', revenue: 108, profit: 11, note: 'Second revision' },
      ],
    });

    const fy = res.accountsByYear.get('2022-23')!;
    expect(fy.active.id).toBe('R3');
    expect(fy.original.id).toBe('R1');
    expect(fy.superseded.map((s) => s.filingId)).toEqual(['R1', 'R2']);
  });

  it('detects ambiguous same-date revisions without clear marker', () => {
    const res = runResolve({
      company: 'Ambig Co',
      filings: [
        { id: 'A1', form: 'Accounts', filed: '2023-10-20', financial_year: '2022-23', unit: 'lakhs', revenue: 100, profit: 10 },
        { id: 'A2', form: 'Accounts', filed: '2023-10-20', financial_year: '2022-23', unit: 'lakhs', revenue: 102, profit: 12 },
      ],
    });

    const fy = res.accountsByYear.get('2022-23')!;
    expect(fy.hasAmbiguousRevision).toBe(true);
    expect(res.issues.some((i) => i.code === 'AMBIGUOUS_REVISION')).toBe(true);
  });

  it('does not label Accounts as late based solely on a fixed 30 October cutoff', () => {
    const res = runResolve({
      company: 'Late Check Co',
      filings: [
        { id: 'L1', form: 'Accounts', filed: '2022-10-30', financial_year: '2021-22', unit: 'lakhs', revenue: 50, profit: 5 },
        { id: 'L2', form: 'Accounts', filed: '2023-10-31', financial_year: '2022-23', unit: 'lakhs', revenue: 60, profit: 6 },
        { id: 'L3', form: 'Accounts', filed: '2024-01-12', financial_year: '2022-23', unit: 'lakhs', revenue: 62, profit: 7, note: 'Revised' },
      ],
    });

    const lateIssues = res.issues.filter((i) => i.title.toLowerCase().includes('late') || i.title.toLowerCase().includes('30 october'));
    expect(lateIssues).toHaveLength(0);
  });

  it('preserves unknown forms as unrecognised events and adds an issue', () => {
    const res = runResolve({
      company: 'Unknown Form Co',
      filings: [
        { id: 'U1', form: 'Board resolution', filed: '2024-05-12' },
      ],
    });

    expect(res.filings).toHaveLength(1);
    expect(res.filings[0].isUnknownForm).toBe(true);
    expect(res.issues.some((i) => i.code === 'UNKNOWN_FORM')).toBe(true);
  });
});
