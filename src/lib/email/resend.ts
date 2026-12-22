import { formatUsd } from '../engine/optimizer';
import type { CtaTier } from '../engine/types';

export interface SendReportEmailInput {
  to: string;
  reportUrl: string;
  currentMonthlyCost: number;
  optimisedMonthlyCost: number;
  annualSavings: number;
  savingsPct: number;
  ctaTier: CtaTier;
}

export interface SendEmailResult {
  sent: boolean;
  provider: 'resend';
  reason?: 'email_not_configured' | 'send_failed';
  messageId?: string;
}

/**
 * Minimal zero-dependency transactional email sender using Resend's REST API.
 * Gracefully degrades when RESEND_API_KEY is unset so lead capture still succeeds.
 */
export async function sendReportEmail(
  input: SendReportEmailInput,
  options?: { apiKey?: string; fromEmail?: string; fetchImpl?: typeof fetch }
): Promise<SendEmailResult> {
  const apiKey = options?.apiKey ?? process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, provider: 'resend', reason: 'email_not_configured' };
  }

  const fromEmail =
    options?.fromEmail ??
    process.env.RESEND_FROM_EMAIL?.trim() ??
    'TokenTrim by Meterline <onboarding@resend.dev>';
  const fetchImpl = options?.fetchImpl ?? fetch;

  const isLean = input.ctaTier === 'already_efficient';
  const isHighSavings = input.ctaTier === 'enterprise_meterline';

  const subject = isLean
    ? 'Your TokenTrim audit: your LLM stack is already lean'
    : `Your TokenTrim audit: potential savings of ${formatUsd(input.annualSavings)}/yr`;

  const headline = isLean
    ? 'Your stack is already close to optimal'
    : `Potential annual savings: ${formatUsd(input.annualSavings)}/yr (${input.savingsPct.toFixed(0)}% lower)`;

  const ctaParagraph = isHighSavings
    ? `<p style="margin:16px 0;color:#0f172a;">Because your workload clears <strong>$1,000/month in potential savings</strong>, reply directly to this email to book a 15-minute Meterline routing &amp; committed-capacity review.</p>`
    : isLean
      ? `<p style="margin:16px 0;color:#0f172a;">We won&apos;t invent fake savings. You&apos;re opted in to price-drop notes when providers cut token prices for your stack.</p>`
      : `<p style="margin:16px 0;color:#0f172a;">Your email and company name are strictly stripped from the public report URL so you can safely share it with your team.</p>`;

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;line-height:1.5;">
      <p style="font-size:13px;font-weight:700;color:#047857;margin:0 0 8px;">TokenTrim by Meterline</p>
      <h1 style="font-size:22px;margin:0 0 12px;">${headline}</h1>
      <p style="margin:0 0 16px;color:#334155;">
        Current spend: <strong>${formatUsd(input.currentMonthlyCost)}/mo</strong> &rarr;
        Optimised spend: <strong>${formatUsd(input.optimisedMonthlyCost)}/mo</strong>
      </p>
      ${ctaParagraph}
      <p style="margin:24px 0;">
        <a href="${input.reportUrl}" style="display:inline-block;background:#047857;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px;">
          Open your shareable report
        </a>
      </p>
      <p style="font-size:12px;color:#64748b;margin-top:24px;">
        Direct link: <a href="${input.reportUrl}" style="color:#047857;">${input.reportUrl}</a><br/>
        Email &amp; company name are never shown on the public link.
      </p>
    </div>
  `.trim();

  const text = [
    'TokenTrim by Meterline',
    headline,
    `Current: ${formatUsd(input.currentMonthlyCost)}/mo -> Optimised: ${formatUsd(input.optimisedMonthlyCost)}/mo`,
    `Open your shareable report (email & company stripped): ${input.reportUrl}`,
    isHighSavings
      ? 'Reply to this email to schedule a 15-min Meterline routing & committed-capacity call.'
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [input.to],
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      return { sent: false, provider: 'resend', reason: 'send_failed' };
    }

    const data = (await res.json()) as { id?: string };
    return { sent: true, provider: 'resend', messageId: data.id };
  } catch {
    return { sent: false, provider: 'resend', reason: 'send_failed' };
  }
}
