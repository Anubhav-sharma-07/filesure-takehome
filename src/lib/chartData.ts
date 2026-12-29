import type { StoryYear } from './types.ts';

export interface ChartPoint {
  financialYear: string;
  shortLabel: string;
  status: StoryYear['status'];
  revenueInr: number | null;
  revenueCrores: number | null;
  profitInr: number | null;
  profitLakhs: number | null;
  isLoss: boolean;
  isMissing: boolean;
  isSuspectUnit: boolean;
  filingId: string | null;
  unitStatusLabel: string;
  yoyRevenueLabel: string | null;
  yoyProfitLabel: string | null;
  inferredRevenueInr: number | null;
  inferredProfitInr: number | null;
  suggestedUnit: string | null;
}

function toShortFyLabel(fy: string): string {
  // "2023-24" -> "23-24"
  return fy.length === 7 ? fy.slice(2) : fy;
}

/**
 * Pure transformation from StoryYear[] -> chart series data.
 * - Uses ONLY reported normalized values (never replaces with unverified inferred values).
 * - Leaves missing years as null (never 0) so charts show genuine gaps.
 * - Passes through pre-computed YoY labels from StoryModel without recalculating.
 */
export function buildChartData(years: readonly StoryYear[]): ChartPoint[] {
  return years.map((y) => {
    const isMissing = y.status === 'missing';
    const isSuspectUnit = y.status === 'suspected-unit-error';
    const originalUnit = y.provenance?.revenue.originalUnit ?? null;

    let unitStatusLabel: string;
    if (isMissing) {
      unitStatusLabel = 'Missing accounts (gap, not zero)';
    } else if (isSuspectUnit) {
      unitStatusLabel = `Suspected unit issue (reported in ${originalUnit ?? 'unknown unit'})`;
    } else if (y.status === 'revised') {
      unitStatusLabel = `Revised filing · reported in ${originalUnit ?? 'INR'}`;
    } else {
      unitStatusLabel = `Reported in ${originalUnit ?? 'INR'}`;
    }

    return {
      financialYear: y.financialYear,
      shortLabel: toShortFyLabel(y.financialYear),
      status: y.status,
      revenueInr: isMissing ? null : y.revenueInr,
      revenueCrores: isMissing || y.revenueInr === null ? null : y.revenueInr / 10_000_000,
      profitInr: isMissing ? null : y.profitInr,
      profitLakhs: isMissing || y.profitInr === null ? null : y.profitInr / 100_000,
      isLoss: !isMissing && y.isLoss,
      isMissing,
      isSuspectUnit,
      filingId: y.filingIds[0] ?? null,
      unitStatusLabel,
      yoyRevenueLabel: y.yoy?.revenueLabel ?? null,
      yoyProfitLabel: y.yoy?.profitLabel ?? null,
      inferredRevenueInr: y.unitAnomaly?.inferredRevenueInr ?? null,
      inferredProfitInr: y.unitAnomaly?.inferredProfitInr ?? null,
      suggestedUnit: y.unitAnomaly?.suggestedUnit ?? null,
    };
  });
}

export function formatAxisCrores(value: number): string {
  if (value === 0) return '₹0';
  if (Math.abs(value) < 1) return `₹${Number(value.toFixed(2))} Cr`;
  return `₹${Number(value.toFixed(1))} Cr`;
}

export function formatAxisLakhs(value: number): string {
  if (value === 0) return '₹0';
  return `₹${Math.round(value)}L`;
}
