import { describe, it, expect } from 'vitest';
import validSampleRaw from '../../test-inputs/valid-sample.json?raw';
import missingYearRaw from '../../test-inputs/missing-year.json?raw';
import duplicateFilingsRaw from '../../test-inputs/duplicate-filings.json?raw';
import unitAnomalyRaw from '../../test-inputs/unit-anomaly.json?raw';
import invalidDateRaw from '../../test-inputs/invalid-date.json?raw';
import malformedRaw from '../../test-inputs/malformed.json?raw';
import oversizedDatasetRaw from '../../test-inputs/oversized-dataset.json?raw';
import {
  analyzeFileContent,
  analyzePastedJson,
  formatFileSize,
  isSupportedJsonFile,
  MAX_UPLOAD_BYTES,
} from '../lib/inputHandler.ts';
import { buildChartData } from '../lib/chartData.ts';

const FIXTURES: Record<string, string> = {
  'valid-sample.json': validSampleRaw,
  'missing-year.json': missingYearRaw,
  'duplicate-filings.json': duplicateFilingsRaw,
  'unit-anomaly.json': unitAnomalyRaw,
  'invalid-date.json': invalidDateRaw,
  'malformed.json': malformedRaw,
  'oversized-dataset.json': oversizedDatasetRaw,
};

function readFixture(name: string): string {
  return FIXTURES[name];
}

describe('inputHandler.ts', () => {
  it('validates supported file types and formats readable file sizes', () => {
    expect(isSupportedJsonFile({ name: 'filings.json', size: 100 })).toBe(true);
    expect(isSupportedJsonFile({ name: 'FILINGS.JSON', size: 100 })).toBe(true);
    expect(isSupportedJsonFile({ name: 'data.txt', size: 100, type: 'application/json' })).toBe(true);
    expect(isSupportedJsonFile({ name: 'data.csv', size: 100, type: 'text/csv' })).toBe(false);

    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.00 MB');
  });

  it('rejects unsupported file types and files over 2 MB with clear hints', () => {
    const csvRes = analyzeFileContent({ name: 'filings.csv', size: 100, type: 'text/csv' }, '{}');
    expect(csvRes.ok).toBe(false);
    expect(csvRes.error?.message).toContain('Unsupported file type');
    expect(csvRes.error?.hint).toBeTruthy();

    const bigRes = analyzeFileContent(
      { name: 'huge.json', size: MAX_UPLOAD_BYTES + 1, type: 'application/json' },
      '{}',
    );
    expect(bigRes.ok).toBe(false);
    expect(bigRes.error?.message).toContain('2 MB');
  });

  it('processes valid-sample.json and produces updated chart & timeline data', () => {
    const raw = readFixture('valid-sample.json');
    const res = analyzeFileContent({ name: 'valid-sample.json', size: raw.length }, raw);
    expect(res.ok).toBe(true);
    expect(res.story?.company.name).toBe('Narmada Logistics Private Limited');
    expect(res.story?.years).toHaveLength(3);

    const chartPoints = buildChartData(res.story!.years);
    expect(chartPoints).toHaveLength(3);
    expect(chartPoints[0].financialYear).toBe('2020-21');
    expect(chartPoints[2].revenueInr).toBe(16_500_000);
  });

  it('preserves missing years after upload (missing-year.json)', () => {
    const raw = readFixture('missing-year.json');
    const res = analyzePastedJson(raw);
    expect(res.ok).toBe(true);
    expect(res.story?.summary.missingYearsCount).toBe(1);
    const fy2122 = res.story?.years.find((y) => y.financialYear === '2021-22');
    expect(fy2122?.status).toBe('missing');
    expect(fy2122?.revenueInr).toBeNull();
  });

  it('preserves duplicate and revised filing resolution (duplicate-filings.json)', () => {
    const raw = readFixture('duplicate-filings.json');
    const res = analyzePastedJson(raw);
    expect(res.ok).toBe(true);
    expect(res.story?.issues.some((i) => i.code === 'DUPLICATE_IDENTICAL')).toBe(true);
    expect(res.story?.issues.some((i) => i.code === 'REVISED_ACCOUNTS')).toBe(true);
    const fy2223 = res.story?.years.find((y) => y.financialYear === '2022-23');
    expect(fy2223?.supersededFilings).toHaveLength(1);
    expect(fy2223?.supersededFilings[0].filingId).toBe('D1002');
  });

  it('preserves suspected unit anomaly without overwriting reported figures (unit-anomaly.json)', () => {
    const raw = readFixture('unit-anomaly.json');
    const res = analyzePastedJson(raw);
    expect(res.ok).toBe(true);
    const fy2223 = res.story?.years.find((y) => y.financialYear === '2022-23');
    expect(fy2223?.status).toBe('suspected-unit-error');
    expect(fy2223?.revenueInr).toBe(580_000); // reported preserved
    expect(fy2223?.unitAnomaly?.suggestedUnit).toBe('crores');
    expect(fy2223?.unitAnomaly?.inferredRevenueInr).toBe(58_000_000);
  });

  it('skips invalid calendar date records while keeping valid records (invalid-date.json)', () => {
    const raw = readFixture('invalid-date.json');
    const res = analyzePastedJson(raw);
    expect(res.ok).toBe(true);
    expect(res.story?.summary.skippedRecordsCount).toBe(1);
    expect(res.story?.years).toHaveLength(1);
    expect(res.story?.years[0].financialYear).toBe('2023-24');
  });

  it('rejects malformed JSON syntax cleanly (malformed.json)', () => {
    const raw = readFixture('malformed.json');
    const res = analyzePastedJson(raw);
    expect(res.ok).toBe(false);
    expect(res.story).toBeNull();
    expect(res.error?.message).toContain('malformed JSON');
  });

  it('rejects oversized collection count (oversized-dataset.json)', () => {
    const raw = readFixture('oversized-dataset.json');
    const res = analyzeFileContent({ name: 'oversized-dataset.json', size: raw.length }, raw);
    expect(res.ok).toBe(false);
    expect(res.error?.message).toContain('5000');
  });

  it('handles datasets with no usable accounts records gracefully', () => {
    const raw = JSON.stringify({
      company: 'No Accounts Co',
      filings: [{ id: 'N1', form: 'Incorporation', filed: '2024-01-10', directors: ['A'], capital_inr: 100000 }],
    });
    const res = analyzePastedJson(raw);
    expect(res.ok).toBe(true);
    expect(res.story?.years).toHaveLength(0);
    expect(res.story?.summary.verdict).toContain('No financial accounts');
  });
});
