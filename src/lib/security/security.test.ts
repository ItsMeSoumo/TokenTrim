import { describe, expect, it } from 'vitest';
import { getClientIp } from './ip';
import { FixedWindowRateLimiter } from './rateLimit';
import { DailySpendCapTracker } from './spendCap';

describe('security — rate limiting and $5/day spend cap', () => {
  it('blocks requests past the fixed-window IP limit and resets after window expires', () => {
    const limiter = new FixedWindowRateLimiter({ limit: 3, windowMs: 60_000 });

    expect(limiter.check('ip:1.2.3.4', 0).allowed).toBe(true);
    expect(limiter.check('ip:1.2.3.4', 10_000).allowed).toBe(true);
    expect(limiter.check('ip:1.2.3.4', 20_000).allowed).toBe(true);

    const blocked = limiter.check('ip:1.2.3.4', 30_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(30);

    // Different IP is unaffected.
    expect(limiter.check('ip:5.6.7.8', 30_000).allowed).toBe(true);

    // Window expiry resets counter cleanly.
    const reset = limiter.check('ip:1.2.3.4', 60_001);
    expect(reset.allowed).toBe(true);
    expect(reset.remaining).toBe(2);
  });

  it('enforces the hard daily spend cap and supports reservation reconciliation', () => {
    const tracker = new DailySpendCapTracker({ capUsd: 0.05, defaultEstimateUsd: 0.02 });
    const day1 = new Date('2026-12-20T12:00:00Z');
    const day2 = new Date('2026-12-21T00:01:00Z');

    const r1 = tracker.reserve(0.02, day1);
    expect(r1.allowed).toBe(true);

    const r2 = tracker.reserve(0.02, day1);
    expect(r2.allowed).toBe(true);

    // Next $0.02 would exceed $0.05 cap -> blocked!
    const r3 = tracker.reserve(0.02, day1);
    expect(r3.allowed).toBe(false);

    // Reconciling r1 down to actual cost ($0.001) frees budget safely.
    tracker.reconcile(r1.dayKey, r1.reservedUsd, 0.001);
    expect(tracker.getSpentToday(day1)).toBeCloseTo(0.021, 4);

    const r4 = tracker.reserve(0.02, day1);
    expect(r4.allowed).toBe(true);

    // Next UTC day resets spent total cleanly.
    expect(tracker.getSpentToday(day2)).toBe(0);
  });

  it('extracts client IP safely from proxy headers', () => {
    const h = new Headers({ 'x-forwarded-for': '203.0.113.10, 10.0.0.1' });
    expect(getClientIp(h)).toBe('203.0.113.10');
    expect(getClientIp(new Headers({ 'x-real-ip': '198.51.100.7' }))).toBe('198.51.100.7');
    expect(getClientIp(new Headers())).toBe('unknown');
  });
});
