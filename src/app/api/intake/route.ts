import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { parseWorkloadWithGemini } from '@/lib/intake/gemini';
import { MAX_INTAKE_INPUT_CHARS } from '@/lib/intake/prompt';
import { getClientIp } from '@/lib/security/ip';
import { intakeRateLimiter } from '@/lib/security/rateLimit';
import { dailySpendCap } from '@/lib/security/spendCap';

const intakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, 'Please describe your workload in at least 10 characters.')
    .max(
      MAX_INTAKE_INPUT_CHARS,
      `Please keep your description under ${MAX_INTAKE_INPUT_CHARS} characters.`
    ),
});

export async function POST(request: NextRequest) {
  // 1. Kill switch & server key check before consuming rate-limit budget.
  if (process.env.LLM_INTAKE_ENABLED === 'false') {
    return NextResponse.json(
      {
        error: 'ai_disabled',
        message: 'AI intake is temporarily disabled. Please use the manual form below.',
      },
      { status: 503 }
    );
  }

  // 2. Per-IP rate limiting (10 requests per 10 minutes).
  const ip = getClientIp(request.headers);
  const rateCheck = intakeRateLimiter.check(`intake:${ip}`);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: 'rate_limited',
        message: `Too many requests from your IP. Try again in ${rateCheck.retryAfterSeconds}s or use the manual form below.`,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(rateCheck.retryAfterSeconds),
          'X-RateLimit-Limit': String(rateCheck.limit),
          'X-RateLimit-Remaining': String(rateCheck.remaining),
        },
      }
    );
  }

  // 3. Input length & JSON body validation.
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: 'bad_request',
        message: 'Invalid request JSON.',
      },
      { status: 400 }
    );
  }

  const parsedBody = intakeRequestSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      {
        error: 'invalid_input',
        message: parsedBody.error.issues[0]?.message ?? 'Invalid description.',
      },
      { status: 400 }
    );
  }

  // 4. Hard daily spend cap ($5/day ceiling) via pre-request reservation.
  const reservation = dailySpendCap.reserve();
  if (!reservation.allowed) {
    return NextResponse.json(
      {
        error: 'daily_cap_reached',
        message:
          'Daily AI intake limit reached to protect our API budget. Please use the manual form below — all cost calculations remain 100% free and instant.',
      },
      { status: 429 }
    );
  }

  // 5. Call Gemini with strict timeout + schema validation.
  const result = await parseWorkloadWithGemini(parsedBody.data.description);
  if (!result.ok) {
    if (result.refundReservation) {
      dailySpendCap.reconcile(reservation.dayKey, reservation.reservedUsd, 0);
    }
    const status = result.code === 'ai_unavailable' ? 503 : result.code === 'timeout' ? 504 : 502;
    return NextResponse.json(
      {
        error: result.code,
        message: result.message,
      },
      { status }
    );
  }

  // Reconcile reserved upper bound with actual reported usage cost.
  dailySpendCap.reconcile(reservation.dayKey, reservation.reservedUsd, result.actualCostUsd);

  return NextResponse.json(
    {
      lines: result.lines,
      meta: {
        model: result.model,
        rateRemaining: rateCheck.remaining,
      },
    },
    {
      status: 200,
      headers: {
        'X-RateLimit-Limit': String(rateCheck.limit),
        'X-RateLimit-Remaining': String(rateCheck.remaining),
      },
    }
  );
}
