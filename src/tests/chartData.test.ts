import { describe, it, expect } from 'vitest';
import sampleData from '../data/filings.json' with { type: 'json' };
import { buildStory } from '../lib/buildStory.ts';
import {
  buildChartData,
  computeNiceAxisTicks,
  formatAxisCrores,
  formatAxisLakhs,
} from '../lib/chartData.ts';
import { formatDisplayDate, formatIsoDatesInText, pluralize } from '../lib/displayFormat.ts';

describe('chartData.ts', () => {
  it('keeps missing financial years as null gaps (never zero)', () => {
    const story = buildStory(sampleData);
    const points = buildChartData(story.years);

    const fy2021 = points.find((p) => p.financialYear === '2020-21')!;
    expect(fy2021.isMissing).toBe(true);
    expect(fy2021.revenueInr).toBeNull();
    expect(fy2021.revenueCrores).toBeNull();
    expect(fy2021.profitInr).toBeNull();
    expect(fy2021.profitLakhs).toBeNull();
  });

  it('retains reported values for suspected unit anomalies and keeps inferred values separate', () => {
    const story = buildStory(sampleData);
    const points = buildChartData(story.years);

    const fy2324 = points.find((p) => p.financialYear === '2023-24')!;
    expect(fy2324.isSuspectUnit).toBe(true);
    expect(fy2324.revenueInr).toBe(891_000);
    expect(fy2324.revenueCrores).toBeCloseTo(0.0891, 6);
    expect(fy2324.profitInr).toBe(77_000);
    expect(fy2324.profitLakhs).toBeCloseTo(0.77, 6);
    expect(fy2324.suggestedUnit).toBe('crores');
    expect(fy2324.inferredRevenueInr).toBe(89_100_000);
    expect(fy2324.inferredRevenueCrores).toBeCloseTo(8.91, 6);
    expect(fy2324.inferredProfitLakhs).toBeCloseTo(77, 6);
    expect(fy2324.filingId).toBe('S1239');
  });

  it('represents positive profits above zero and negative losses below zero', () => {
    const story = buildStory(sampleData);
    const points = buildChartData(story.years);

    const fy1617 = points.find((p) => p.financialYear === '2016-17')!;
    expect(fy1617.isLoss).toBe(true);
    expect(fy1617.profitLakhs).toBe(-3.1);

    const fy2425 = points.find((p) => p.financialYear === '2024-25')!;
    expect(fy2425.isLoss).toBe(false);
    expect(fy2425.profitLakhs).toBe(102.3);
  });

  it('does not introduce false YoY calculations on FY 2023-24 or FY 2024-25', () => {
    const story = buildStory(sampleData);
    const points = buildChartData(story.years);

    const fy2324 = points.find((p) => p.financialYear === '2023-24')!;
    expect(fy2324.yoyRevenueLabel).toContain('unresolved unit issue');

    const fy2425 = points.find((p) => p.financialYear === '2024-25')!;
    expect(fy2425.yoyRevenueLabel).toContain('unresolved unit issue');
    expect(fy2425.yoyRevenueLabel).not.toContain('12522');
  });

  it('formats axis labels cleanly (minus before rupee sign) and handles empty/single-year datasets', () => {
    expect(formatAxisCrores(0)).toBe('₹0');
    expect(formatAxisCrores(6.38)).toBe('₹6.4 Cr');
    expect(formatAxisCrores(0.0891)).toBe('₹0.09 Cr');
    expect(formatAxisLakhs(0)).toBe('₹0');
    expect(formatAxisLakhs(-0.2)).toBe('-₹0.2L');
    expect(formatAxisLakhs(0.2)).toBe('₹0.2L');
    expect(formatAxisLakhs(-30)).toBe('-₹30L');
    expect(formatAxisLakhs(-22.6)).toBe('-₹23L');
    expect(formatAxisLakhs(35)).toBe('₹35L');

    expect(buildChartData([])).toEqual([]);

    const oneYear = buildStory({
      company: 'Solo Ltd',
      filings: [
        { id: 'S1', form: 'Accounts', filed: '2024-10-15', financial_year: '2023-24', unit: 'lakhs', revenue: 50, profit: 5 },
      ],
    });
    const soloPoints = buildChartData(oneYear.years);
    expect(soloPoints).toHaveLength(1);
    expect(soloPoints[0].shortLabel).toBe('23-24');
  });

  it('computes clean dynamic axis tick intervals including zero across scales', () => {
    expect(computeNiceAxisTicks([])).toEqual([0]);
    expect(computeNiceAxisTicks([null, null])).toEqual([0]);
    expect(computeNiceAxisTicks([0, 0])).toEqual([0]);
    // Sample profit/loss range: -22.6L to 102.3L -> clean 25L steps
    expect(computeNiceAxisTicks([-22.6, 102.3, null])).toEqual([-25, 0, 25, 50, 75, 100, 125]);
    // Very small dataset
    const smallTicks = computeNiceAxisTicks([-0.4, 1.1]);
    expect(smallTicks).toContain(0);
    expect(smallTicks[0]).toBeLessThanOrEqual(-0.4);
    expect(smallTicks[smallTicks.length - 1]).toBeGreaterThanOrEqual(1.1);
    // Large dataset
    const largeTicks = computeNiceAxisTicks([-400, 2200]);
    expect(largeTicks).toContain(0);
    expect(largeTicks[0]).toBeLessThanOrEqual(-400);
    expect(largeTicks[largeTicks.length - 1]).toBeGreaterThanOrEqual(2200);
  });

  it('formats ISO dates as "11 Jul 2016" and handles singular/plural copy naturally', () => {
    expect(formatDisplayDate('2016-07-11')).toBe('11 Jul 2016');
    expect(formatDisplayDate('2025-10-30')).toBe('30 Oct 2025');
    expect(formatDisplayDate('2020-01-05')).toBe('5 Jan 2020');
    expect(formatDisplayDate('not-a-date')).toBe('not-a-date');
    expect(formatIsoDatesInText('Filed 2019-10-29 and 2020-01-20.')).toBe(
      'Filed 29 Oct 2019 and 20 Jan 2020.',
    );

    expect(pluralize(1, 'missing year')).toBe('1 missing year');
    expect(pluralize(2, 'missing year')).toBe('2 missing years');
    expect(pluralize(1, 'note')).toBe('1 note');
    expect(pluralize(5, 'note')).toBe('5 notes');
    expect(pluralize(2, 'copy', 'copies')).toBe('2 copies');
  });
});
