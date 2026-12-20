export const DEFAULT_DAILY_SPEND_CAP_USD = 5.0;

/**
 * Conservative upper-bound reservation per intake call BEFORE hitting the LLM.
 * Even on a full 1,500-char prompt + ~1,000-token structured JSON reply, Gemini Flash-Lite
 * costs a fraction of a cent; reserving $0.01 guarantees worst-case spend stays strictly
 * under $5/day (<= 500 calls/day hard ceiling) even if usage metadata is missing.
 */
export const DEFAULT_ESTIMATED_COST_PER_CALL_USD = 0.01;

export interface SpendReservationResult {
  allowed: boolean;
  dayKey: string;
  reservedUsd: number;
  spentTodayUsd: number;
  capUsd: number;
  remainingUsd: number;
}

/**
 * Tracks daily LLM API spend in UTC calendar buckets to enforce a hard $5/day safety cap.
 * Uses pre-request reservation + optional post-response reconciliation so concurrent
 * requests cannot race past the daily ceiling.
 */
export class DailySpendCapTracker {
  private readonly dailyTotals = new Map<string, number>();
  private readonly capUsd: number;
  private readonly defaultEstimateUsd: number;

  constructor(options?: { capUsd?: number; defaultEstimateUsd?: number }) {
    this.capUsd = options?.capUsd ?? DEFAULT_DAILY_SPEND_CAP_USD;
    this.defaultEstimateUsd = options?.defaultEstimateUsd ?? DEFAULT_ESTIMATED_COST_PER_CALL_USD;
  }

  getDayKey(now: Date = new Date()): string {
    return now.toISOString().slice(0, 10);
  }

  getSpentToday(now: Date = new Date()): number {
    const key = this.getDayKey(now);
    return roundUsd(this.dailyTotals.get(key) ?? 0);
  }

  reserve(estimateUsd: number = this.defaultEstimateUsd, now: Date = new Date()): SpendReservationResult {
    const dayKey = this.getDayKey(now);
    this.pruneOldDays(dayKey);

    const safeEstimate = Math.max(0, estimateUsd);
    const current = this.dailyTotals.get(dayKey) ?? 0;

    if (current + safeEstimate > this.capUsd + 1e-9) {
      return {
        allowed: false,
        dayKey,
        reservedUsd: 0,
        spentTodayUsd: roundUsd(current),
        capUsd: this.capUsd,
        remainingUsd: roundUsd(Math.max(0, this.capUsd - current)),
      };
    }

    const updated = current + safeEstimate;
    this.dailyTotals.set(dayKey, updated);

    return {
      allowed: true,
      dayKey,
      reservedUsd: safeEstimate,
      spentTodayUsd: roundUsd(updated),
      capUsd: this.capUsd,
      remainingUsd: roundUsd(Math.max(0, this.capUsd - updated)),
    };
  }

  /**
   * Reconciles a pre-reserved estimate with the actual billed cost (or refunds if call failed before billing).
   * Never drops total below 0.
   */
  reconcile(dayKey: string, reservedUsd: number, actualUsd: number): void {
    const current = this.dailyTotals.get(dayKey) ?? 0;
    const adjusted = Math.max(0, current - reservedUsd + Math.max(0, actualUsd));
    this.dailyTotals.set(dayKey, adjusted);
  }

  private pruneOldDays(activeDayKey: string): void {
    for (const key of this.dailyTotals.keys()) {
      if (key !== activeDayKey) {
        this.dailyTotals.delete(key);
      }
    }
  }
}

function roundUsd(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

const globalForSpendCap = globalThis as unknown as {
  tokenTrimDailySpendCap?: DailySpendCapTracker;
};

function parseConfiguredCap(): number {
  const raw = process.env.LLM_DAILY_SPEND_CAP_USD;
  if (!raw) {
    return DEFAULT_DAILY_SPEND_CAP_USD;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_DAILY_SPEND_CAP_USD;
  }
  // Never allow env misconfiguration to exceed the $5/day safety guarantee.
  return Math.min(parsed, DEFAULT_DAILY_SPEND_CAP_USD);
}

export const dailySpendCap =
  globalForSpendCap.tokenTrimDailySpendCap ??
  new DailySpendCapTracker({
    capUsd: parseConfiguredCap(),
    defaultEstimateUsd: DEFAULT_ESTIMATED_COST_PER_CALL_USD,
  });

globalForSpendCap.tokenTrimDailySpendCap = dailySpendCap;
