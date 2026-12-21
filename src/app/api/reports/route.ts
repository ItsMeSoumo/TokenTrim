import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { optimizeWorkload } from '@/lib/engine/optimizer';
import { workloadLineSchema } from '@/lib/models/validation';
import { toPublicReport } from '@/lib/reports/sanitize';
import { generateReportId, getReportStore } from '@/lib/reports/store';
import { getClientIp } from '@/lib/security/ip';
import { reportsRateLimiter } from '@/lib/security/rateLimit';

const createReportRequestSchema = z.object({
  lines: z.array(workloadLineSchema).min(1).max(10),
});

export async function POST(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const rateCheck = reportsRateLimiter.check(`reports:${ip}`);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: 'rate_limited',
        message: `Too many reports created recently. Please try again in ${rateCheck.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(rateCheck.retryAfterSeconds),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'bad_request', message: 'Invalid JSON payload.' },
      { status: 400 }
    );
  }

  const parsed = createReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'invalid_workload',
        message: parsed.error.issues[0]?.message ?? 'Invalid workload lines.',
      },
      { status: 400 }
    );
  }

  // Always recompute deterministically on the server — never trust client-supplied savings numbers.
  const report = optimizeWorkload(parsed.data.lines);
  const id = generateReportId();
  const createdAt = new Date().toISOString();

  const stored = await getReportStore().create({
    id,
    createdAt,
    lines: parsed.data.lines,
    report,
  });

  return NextResponse.json(
    {
      id: stored.id,
      url: `/r/${stored.id}`,
      publicReport: toPublicReport(stored),
    },
    { status: 201 }
  );
}
