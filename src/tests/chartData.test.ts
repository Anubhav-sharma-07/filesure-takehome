import { describe, it, expect } from 'vitest';
import sampleData from '../data/filings.json' with { type: 'json' };
import { buildStory } from '../lib/buildStory.ts';
import { buildChartData, formatAxisCrores, formatAxisLakhs } from '../lib/chartData.ts';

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

  it('formats axis labels cleanly and handles empty/single-year datasets', () => {
    expect(formatAxisCrores(0)).toBe('₹0');
    expect(formatAxisCrores(6.38)).toBe('₹6.4 Cr');
    expect(formatAxisLakhs(0)).toBe('₹0');
    expect(formatAxisLakhs(-22.6)).toBe('₹-23L');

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
});
