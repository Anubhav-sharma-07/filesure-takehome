import { describe, it, expect } from 'vitest';
import sampleData from '../data/filings.json' with { type: 'json' };
import { validateInput } from '../lib/validate.ts';
import { normalizeFilings } from '../lib/normalize.ts';
import { resolveFilings } from '../lib/resolve.ts';
import { analyzeResolution, formatRatio } from '../lib/analyze.ts';

function runAnalyze(input: unknown) {
  const v = validateInput(input);
  const n = normalizeFilings(v.validEntries);
  const r = resolveFilings(n, v.errors);
  return analyzeResolution(r);
}

describe('analyze.ts', () => {
  it('flags S1239 (FY 2023-24) as a suspected unit inconsistency without silently altering reported values', () => {
    const analysis = runAnalyze(sampleData);

    const fy2324 = analysis.years.find((y) => y.financialYear === '2023-24')!;
    expect(fy2324.status).toBe('suspected-unit-error');
    // Reported values are preserved (NOT silently overwritten)
    expect(fy2324.revenueInr).toBe(891000);
    expect(fy2324.profitInr).toBe(77000);
    expect(fy2324.provenance?.revenue.valueType).toBe('reported');

    // Inferred alternative recorded separately with full provenance and human review flag
    expect(fy2324.unitAnomaly).not.toBeNull();
    expect(fy2324.unitAnomaly?.suggestedUnit).toBe('crores');
    expect(fy2324.unitAnomaly?.inferredRevenueInr).toBe(89100000);
    expect(fy2324.unitAnomaly?.inferredProfitInr).toBe(7700000);
    expect(fy2324.unitAnomaly?.revenueProvenance?.valueType).toBe('inferred');
    expect(fy2324.unitAnomaly?.requiresHumanReview).toBe(true);
  });

  it('detects missing year 2020-21, loss years, and loan chronology warning in sample data', () => {
    const analysis = runAnalyze(sampleData);
    expect(analysis.missingYears).toEqual(['2020-21']);
    expect(analysis.lossYears).toEqual(['2016-17', '2019-20']);
    expect(analysis.unitAnomalies.map((u) => u.financialYear)).toEqual(['2023-24']);
    expect(analysis.issues.some((i) => i.code === 'LOAN_CHRONOLOGY' && i.filingIds.includes('S1190'))).toBe(true);
  });

  it('does not compute YoY percentage when prior profit is negative or missing', () => {
    const analysis = runAnalyze(sampleData);
    const fy1718 = analysis.years.find((y) => y.financialYear === '2017-18')!;
    expect(fy1718.yoy?.profitPct).toBeNull();
    expect(fy1718.yoy?.profitLabel).toBe('moved from loss to profit');

    const fy2122 = analysis.years.find((y) => y.financialYear === '2021-22')!;
    expect(fy2122.yoy).toBeNull();
  });

  it('does not compute misleading YoY % for FY 2023-24 or FY 2024-25 when unit anomaly is unresolved', () => {
    const analysis = runAnalyze(sampleData);

    const fy2324 = analysis.years.find((y) => y.financialYear === '2023-24')!;
    expect(fy2324.yoy?.revenuePct).toBeNull();
    expect(fy2324.yoy?.profitPct).toBeNull();
    expect(fy2324.yoy?.revenueLabel).toContain("this year's reported figures have an unresolved unit issue");

    const fy2425 = analysis.years.find((y) => y.financialYear === '2024-25')!;
    expect(fy2425.yoy?.revenuePct).toBeNull();
    expect(fy2425.yoy?.profitPct).toBeNull();
    expect(fy2425.yoy?.revenueLabel).toBe(
      "Year-on-year comparison unavailable because the previous year's reported figures have an unresolved unit issue.",
    );
  });

  it('detects reverse unit error (lakhs labelled as crores) without silently altering reported values', () => {
    const analysis = runAnalyze({
      company: 'Reverse Scale Ltd',
      filings: [
        { id: 'U1', form: 'Accounts', filed: '2020-10-20', financial_year: '2019-20', unit: 'crores', revenue: 5, profit: 0.5 },
        { id: 'U2', form: 'Accounts', filed: '2021-10-20', financial_year: '2020-21', unit: 'crores', revenue: 600, profit: 60 },
        { id: 'U3', form: 'Accounts', filed: '2022-10-20', financial_year: '2021-22', unit: 'crores', revenue: 7, profit: 0.7 },
      ],
    });

    const fy2021 = analysis.years.find((y) => y.financialYear === '2020-21')!;
    expect(fy2021.status).toBe('suspected-unit-error');
    expect(fy2021.revenueInr).toBe(6_000_000_000); // reported preserved
    expect(fy2021.unitAnomaly?.suggestedUnit).toBe('lakhs');
    expect(fy2021.unitAnomaly?.inferredRevenueInr).toBe(60_000_000);
  });

  it('does not flag a legitimate 5x revenue jump as a unit anomaly', () => {
    const analysis = runAnalyze({
      company: 'Fast Growth Ltd',
      filings: [
        { id: 'G1', form: 'Accounts', filed: '2021-10-20', financial_year: '2020-21', unit: 'lakhs', revenue: 20, profit: 1 },
        { id: 'G2', form: 'Accounts', filed: '2022-10-20', financial_year: '2021-22', unit: 'lakhs', revenue: 100, profit: 10 },
        { id: 'G3', form: 'Accounts', filed: '2023-10-20', financial_year: '2022-23', unit: 'lakhs', revenue: 150, profit: 15 },
      ],
    });

    expect(analysis.unitAnomalies).toHaveLength(0);
    expect(analysis.years.every((y) => y.status === 'reported')).toBe(true);
  });

  it('marks multiple consecutive missing years as missing (never zero)', () => {
    const analysis = runAnalyze({
      company: 'Gap Co',
      filings: [
        { id: 'M1', form: 'Accounts', filed: '2019-10-20', financial_year: '2018-19', unit: 'lakhs', revenue: 50, profit: 5 },
        { id: 'M2', form: 'Accounts', filed: '2022-10-20', financial_year: '2021-22', unit: 'lakhs', revenue: 80, profit: 8 },
      ],
    });

    expect(analysis.missingYears).toEqual(['2019-20', '2020-21']);
    expect(analysis.years.filter((y) => y.status === 'missing').every((y) => y.revenueInr === null)).toBe(true);
  });

  it('requires human review without inferring when only one neighbour exists', () => {
    const analysis = runAnalyze({
      company: 'One Neighbour',
      filings: [
        { id: 'A1', form: 'Accounts', filed: '2023-10-15', financial_year: '2022-23', unit: 'crores', revenue: 10, profit: 1 },
        { id: 'A2', form: 'Accounts', filed: '2024-10-15', financial_year: '2023-24', unit: 'lakhs', revenue: 12, profit: 1.2 },
      ],
    });
    const fy2324 = analysis.years.find((y) => y.financialYear === '2023-24')!;
    expect(fy2324.unitAnomaly?.suggestedUnit).toBeNull();
    expect(fy2324.unitAnomaly?.confidence).toBe('low');
    expect(fy2324.unitAnomaly?.requiresHumanReview).toBe(true);
  });

  it('formats very small positive ratios as percentages instead of 0x and guards zero denominators', () => {
    expect(formatRatio(891_000 / 63_800_000)).toBe('1.4%');
    expect(formatRatio(891_000 / 112_460_000)).toBe('0.79%');
    expect(formatRatio(0.00005)).toBe('<0.01%');
    expect(formatRatio(89_100_000 / 63_800_000)).toBe('1.4x');
    expect(formatRatio(89_100_000 / 112_460_000)).toBe('0.8x');
    expect(formatRatio(0)).toBe('0%');
    expect(formatRatio(1 / 0)).toBe('unavailable');
    expect(formatRatio(0 / 0)).toBe('unavailable');
    expect(formatRatio(-0.5)).toBe('unavailable');

    const analysis = runAnalyze(sampleData);
    const fy2324 = analysis.years.find((y) => y.financialYear === '2023-24')!;
    expect(fy2324.unitAnomaly?.evidence).toContain('1.4% of FY 2022-23');
    expect(fy2324.unitAnomaly?.evidence).toContain('0.79% of FY 2024-25');
    expect(fy2324.unitAnomaly?.evidence).toContain('1.4x of FY 2022-23');
    expect(fy2324.unitAnomaly?.evidence).toContain('0.8x of FY 2024-25');
    expect(fy2324.unitAnomaly?.evidence).not.toContain('0x');
  });
});
