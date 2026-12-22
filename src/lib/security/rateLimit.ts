export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
}

interface Bucket {
  count: number;
  windowStartMs: number;
}

/**
 * Simple fixed-window in-memory rate limiter keyed by client identifier (IP + route).
 * Note: Sufficient for single-instance / low-to-medium traffic and dev; documented in
 * ARCHITECTURE.md to swap for Upstash Redis / KV for multi-region 10k reports/day scale.
 */
export class FixedWindowRateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;

  constructor(options: { limit: number; windowMs: number; maxKeys?: number }) {
    this.limit = options.limit;
    this.windowMs = options.windowMs;
    this.maxKeys = options.maxKeys ?? 10_000;
  }

  check(key: string, nowMs: number = Date.now()): RateLimitResult {
    this.pruneIfNeeded(nowMs);

    const existing = this.buckets.get(key);
    if (!existing || nowMs - existing.windowStartMs >= this.windowMs) {
      this.buckets.set(key, { count: 1, windowStartMs: nowMs });
      const resetAtMs = nowMs + this.windowMs;
      return {
        allowed: true,
        limit: this.limit,
        remaining: Math.max(0, this.limit - 1),
        resetAtMs,
        retryAfterSeconds: Math.ceil(this.windowMs / 1000),
      };
    }

    const resetAtMs = existing.windowStartMs + this.windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000));

    if (existing.count >= this.limit) {
      return {
        allowed: false,
        limit: this.limit,
        remaining: 0,
        resetAtMs,
        retryAfterSeconds,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      limit: this.limit,
      remaining: Math.max(0, this.limit - existing.count),
      resetAtMs,
      retryAfterSeconds,
    };
  }

  private pruneIfNeeded(nowMs: number): void {
    if (this.buckets.size < this.maxKeys) {
      return;
    }
    for (const [key, bucket] of this.buckets) {
      if (nowMs - bucket.windowStartMs >= this.windowMs) {
        this.buckets.delete(key);
      }
    }
    // If still full under sustained attack, drop oldest insertion.
    if (this.buckets.size >= this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) {
        this.buckets.delete(oldestKey);
      }
    }
  }
}

// Per-IP limits shared across the server process (persisted via globalThis across dev HMR).
const globalForSecurity = globalThis as unknown as {
  tokenTrimIntakeLimiter?: FixedWindowRateLimiter;
  tokenTrimReportsLimiter?: FixedWindowRateLimiter;
  tokenTrimLeadsLimiter?: FixedWindowRateLimiter;
};

/** Intake endpoint: 10 requests per 10 minutes per IP. */
export const intakeRateLimiter =
  globalForSecurity.tokenTrimIntakeLimiter ??
  new FixedWindowRateLimiter({
    limit: 10,
    windowMs: 10 * 60 * 1000,
  });

/** Public report creation endpoint: 20 requests per 10 minutes per IP. */
export const reportsRateLimiter =
  globalForSecurity.tokenTrimReportsLimiter ??
  new FixedWindowRateLimiter({
    limit: 20,
    windowMs: 10 * 60 * 1000,
  });

/** Lead capture endpoint: 5 submissions per 10 minutes per IP. */
export const leadsRateLimiter =
  globalForSecurity.tokenTrimLeadsLimiter ??
  new FixedWindowRateLimiter({
    limit: 5,
    windowMs: 10 * 60 * 1000,
  });

globalForSecurity.tokenTrimIntakeLimiter = intakeRateLimiter;
globalForSecurity.tokenTrimReportsLimiter = reportsRateLimiter;
globalForSecurity.tokenTrimLeadsLimiter = leadsRateLimiter;
