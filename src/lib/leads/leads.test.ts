import { describe, expect, it } from 'vitest';
import { sendReportEmail } from '../email/resend';
import { leadSubmissionSchema } from './validation';

describe('lead capture validation & Resend email sender', () => {
  it('accepts a valid lead linked to an existing reportId', () => {
    const parsed = leadSubmissionSchema.safeParse({
      email: 'lead@startup.dev',
      companyName: 'Startup Labs',
      role: 'CTO',
      monthlySpendBand: '$2k – $10k/mo',
      alertOptIn: true,
      reportId: 'sample-support-bot',
      website: '',
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects invalid email addresses and payloads missing both reportId and lines', () => {
    expect(
      leadSubmissionSchema.safeParse({
        email: 'not-an-email',
        reportId: 'sample-support-bot',
      }).success
    ).toBe(false);

    expect(
      leadSubmissionSchema.safeParse({
        email: 'ok@company.com',
      }).success
    ).toBe(false);
  });

  it('gracefully skips email sending when RESEND_API_KEY is unset', async () => {
    const prev = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
    try {
      const res = await sendReportEmail({
        to: 'user@company.com',
        reportUrl: 'https://tokentrim.example/r/abc12345',
        currentMonthlyCost: 2040,
        optimisedMonthlyCost: 21.54,
        annualSavings: 24221.52,
        savingsPct: 99,
        ctaTier: 'enterprise_meterline',
      });
      expect(res.sent).toBe(false);
      expect(res.reason).toBe('email_not_configured');
    } finally {
      if (prev !== undefined) process.env.RESEND_API_KEY = prev;
    }
  });

  it('sends transactional email payload cleanly to Resend API', async () => {
    let capturedUrl = '';
    let capturedBody = '';
    const fakeFetch: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      capturedBody = String(init?.body ?? '');
      return new Response(JSON.stringify({ id: 'email_123' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const res = await sendReportEmail(
      {
        to: 'founder@acme.io',
        reportUrl: 'https://tokentrim.example/r/sample-support-bot',
        currentMonthlyCost: 2040,
        optimisedMonthlyCost: 21.54,
        annualSavings: 24221.52,
        savingsPct: 99,
        ctaTier: 'enterprise_meterline',
      },
      { apiKey: 're_test_key', fetchImpl: fakeFetch }
    );

    expect(res.sent).toBe(true);
    expect(res.messageId).toBe('email_123');
    expect(capturedUrl).toBe('https://api.resend.com/emails');
    expect(capturedBody).toContain('sample-support-bot');
    expect(capturedBody).toContain('founder@acme.io');
  });

  it('handles Resend API HTTP errors without throwing', async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ error: 'rate_limit' }), { status: 429 });

    const res = await sendReportEmail(
      {
        to: 'founder@acme.io',
        reportUrl: 'https://tokentrim.example/r/abc12345',
        currentMonthlyCost: 100,
        optimisedMonthlyCost: 90,
        annualSavings: 120,
        savingsPct: 10,
        ctaTier: 'already_efficient',
      },
      { apiKey: 're_test_key', fetchImpl: fakeFetch }
    );

    expect(res.sent).toBe(false);
    expect(res.reason).toBe('send_failed');
  });
});
