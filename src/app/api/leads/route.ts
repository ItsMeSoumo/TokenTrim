import { NextRequest, NextResponse } from 'next/server';
import { sendReportEmail } from '@/lib/email/resend';
import { optimizeWorkload } from '@/lib/engine/optimizer';
import { leadSubmissionSchema } from '@/lib/leads/validation';
import { isValidReportId } from '@/lib/reports/sanitize';
import { generateReportId, getReportStore } from '@/lib/reports/store';
import { getClientIp } from '@/lib/security/ip';
import { leadsRateLimiter } from '@/lib/security/rateLimit';

function resolveBaseUrl(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, '');
  }
  const proto = request.headers.get('x-forwarded-proto') ?? 'http';
  const host = request.headers.get('host') ?? 'localhost:3000';
  return `${proto}://${host}`;
}

export async function POST(request: NextRequest) {
  // 1. Per-IP rate limiting (5 lead submissions per 10 minutes).
  const ip = getClientIp(request.headers);
  const rateCheck = leadsRateLimiter.check(`leads:${ip}`);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: 'rate_limited',
        message: `Too many submissions from your IP. Please try again in ${rateCheck.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rateCheck.retryAfterSeconds) },
      }
    );
  }

  // 2. Parse JSON safely.
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'bad_request', message: 'Invalid JSON payload.' },
      { status: 400 }
    );
  }

  // 3. Validate payload against Zod schema.
  const parsed = leadSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'invalid_lead',
        message: parsed.error.issues[0]?.message ?? 'Please check your email and try again.',
      },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // 4. Honeypot bot trap — silently drop automated spam without writing to DB or sending email.
  if (data.website && data.website.trim().length > 0) {
    return NextResponse.json({ ok: true, reportId: null, emailSent: false }, { status: 200 });
  }

  const store = getReportStore();

  // 5. Look up existing report OR deterministically create one from supplied lines.
  let stored = data.reportId && isValidReportId(data.reportId)
    ? await store.getById(data.reportId)
    : null;

  if (!stored) {
    if (!data.lines || data.lines.length === 0) {
      return NextResponse.json(
        { error: 'report_not_found', message: 'Could not find the report to save. Please re-calculate.' },
        { status: 404 }
      );
    }
    const freshReport = optimizeWorkload(data.lines);
    stored = await store.create({
      id: generateReportId(),
      createdAt: new Date().toISOString(),
      lines: data.lines,
      report: freshReport,
    });
  }

  // 6. Store lead privately (never exposed on public /r/[id] views).
  await store.attachLead(stored.id, {
    email: data.email,
    companyName: data.companyName || undefined,
    role: data.role || undefined,
    monthlySpendBand: data.monthlySpendBand,
    alertOptIn: data.alertOptIn,
  });

  const sharePath = `/r/${stored.id}`;
  const absoluteShareUrl = `${resolveBaseUrl(request)}${sharePath}`;

  // 7. Send transactional email via Resend (non-blocking graceful fallback if key unset).
  const emailResult = await sendReportEmail({
    to: data.email,
    reportUrl: absoluteShareUrl,
    currentMonthlyCost: stored.report.totals.currentMonthlyCost,
    optimisedMonthlyCost: stored.report.totals.optimisedWithMeterlineMonthly,
    annualSavings: stored.report.totals.totalSavingsAnnual,
    savingsPct: stored.report.totals.savingsPct,
    ctaTier: stored.report.ctaTier,
  });

  return NextResponse.json(
    {
      ok: true,
      reportId: stored.id,
      shareUrl: sharePath,
      emailSent: emailResult.sent,
      emailReason: emailResult.reason ?? null,
      offerMeterlineCall: stored.report.ctaTier === 'enterprise_meterline',
    },
    { status: 201 }
  );
}
