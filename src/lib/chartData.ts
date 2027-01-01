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
  inferredRevenueCrores: number | null;
  inferredProfitInr: number | null;
  inferredProfitLakhs: number | null;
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
      inferredRevenueCrores:
        y.unitAnomaly?.inferredRevenueInr != null
          ? y.unitAnomaly.inferredRevenueInr / 10_000_000
          : null,
      inferredProfitInr: y.unitAnomaly?.inferredProfitInr ?? null,
      inferredProfitLakhs:
        y.unitAnomaly?.inferredProfitInr != null
          ? y.unitAnomaly.inferredProfitInr / 100_000
          : null,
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
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs < 1) {
    const formatted = Number(abs.toFixed(2));
    if (formatted === 0) return '₹0';
    return `${sign}₹${formatted}L`;
  }
  return `${sign}₹${Math.round(abs)}L`;
}

/**
 * Compute readable axis ticks that always include 0 and use clean multiples
 * (1, 2, 2.5, 5, 10 × 10^k) without hardcoding sample bounds.
 */
export function computeNiceAxisTicks(
  values: readonly (number | null)[],
  targetIntervals = 6,
): number[] {
  const finite = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (finite.length === 0) return [0];

  const minVal = Math.min(0, ...finite);
  const maxVal = Math.max(0, ...finite);
  const span = maxVal - minVal;
  if (span === 0) return [0];

  const rawStep = span / Math.max(2, targetIntervals);
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;

  let niceFactor: number;
  if (normalized <= 1) niceFactor = 1;
  else if (normalized <= 2) niceFactor = 2;
  else if (normalized <= 2.5) niceFactor = 2.5;
  else if (normalized <= 5) niceFactor = 5;
  else niceFactor = 10;

  const step = niceFactor * magnitude;
  const start = Math.floor(minVal / step) * step;
  const end = Math.ceil(maxVal / step) * step;

  const ticks: number[] = [];
  for (let t = start; t <= end + step * 0.001; t += step) {
    // Eliminate tiny float drift (e.g. 0.30000000000000004)
    const clean = Math.abs(t) < step * 1e-9 ? 0 : Number(t.toFixed(6));
    ticks.push(clean);
  }
  return ticks;
}
