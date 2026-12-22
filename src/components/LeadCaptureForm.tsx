'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Bell, CheckCircle2, Loader2, Lock, Mail, PhoneCall } from 'lucide-react';
import { formatUsd } from '@/lib/engine/optimizer';
import type { CtaTier } from '@/lib/engine/types';
import { SPEND_BANDS } from '@/lib/leads/validation';
import type { WorkloadLineInput } from '@/lib/models/types';

export function LeadCaptureForm({
  ctaTier,
  totalSavingsMonthly,
  lines,
  existingReportId,
  onReportCreated,
}: {
  ctaTier: CtaTier;
  totalSavingsMonthly: number;
  lines: WorkloadLineInput[];
  existingReportId: string | null;
  onReportCreated: (url: string) => void;
}) {
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [role, setRole] = useState('');
  const [monthlySpendBand, setMonthlySpendBand] = useState('');
  const [alertOptIn, setAlertOptIn] = useState(ctaTier === 'already_efficient');
  const [website, setWebsite] = useState(''); // Honeypot
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState<{
    shareUrl: string;
    emailSent: boolean;
    offerMeterlineCall: boolean;
  } | null>(null);

  const isEnterprise = ctaTier === 'enterprise_meterline';
  const isLean = ctaTier === 'already_efficient';

  const heading = isEnterprise
    ? `Save your report & book a Meterline call`
    : isLean
      ? 'Get notified when prices drop for your stack'
      : 'Save this report to your inbox';

  const subheading = isEnterprise
    ? `Your stack shows ${formatUsd(totalSavingsMonthly)}/mo in potential savings. We'll email your permanent link and offer a 15-minute routing & committed-capacity review.`
    : isLean
      ? "We'll keep your link handy and email you only if a provider drops prices materially for your models."
      : 'No login required. Receive a permanent link to share with your team.';

  const ctaLabel = isEnterprise
    ? 'Email report & request Meterline call'
    : isLean
      ? 'Save report & watch prices'
      : 'Email me this report';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const cleanLines: WorkloadLineInput[] = lines.map((l) => ({
        id: l.id,
        label: l.label,
        provider: l.provider,
        modelId: l.modelId,
        requestsPerMonth: l.requestsPerMonth,
        avgInputTokens: l.avgInputTokens,
        avgOutputTokens: l.avgOutputTokens,
        taskType: l.taskType,
        qualityRequirement: l.qualityRequirement,
        repeatedPrefixShare: l.repeatedPrefixShare,
        batchEligibleShare: l.batchEligibleShare,
      }));

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          companyName: companyName.trim() || undefined,
          role: role.trim() || undefined,
          monthlySpendBand: monthlySpendBand || undefined,
          alertOptIn,
          website,
          reportId: existingReportId ?? undefined,
          lines: cleanLines,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        shareUrl?: string;
        emailSent?: boolean;
        offerMeterlineCall?: boolean;
        message?: string;
      };

      if (!res.ok || !data.ok || !data.shareUrl) {
        setErrorMsg(data.message ?? 'Could not save report. Please try again.');
        return;
      }

      onReportCreated(data.shareUrl);
      setSuccess({
        shareUrl: data.shareUrl,
        emailSent: Boolean(data.emailSent),
        offerMeterlineCall: Boolean(data.offerMeterlineCall),
      });
    } catch {
      setErrorMsg('Network error while saving your report. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (success) {
    return (
      <div
        id="save-report"
        className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <div className="space-y-1.5 text-sm text-emerald-950">
            <h3 className="font-semibold">Report saved!</h3>
            <p>
              {success.emailSent
                ? `We emailed your report link to ${email}.`
                : `Your report is saved and linked below (transactional email will send once RESEND_API_KEY is enabled on this environment).`}
            </p>
            <p className="text-xs">
              Public link (email &amp; company stripped):{' '}
              <Link href={success.shareUrl} className="font-mono font-semibold underline">
                {success.shareUrl}
              </Link>
            </p>
            {success.offerMeterlineCall && (
              <p className="pt-1 text-xs font-medium text-emerald-900">
                High-savings flag noted — a Meterline engineer will follow up about committed capacity and automated routing.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      id="save-report"
      className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6"
    >
      <div className="mb-4 space-y-1">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800">
          {isEnterprise ? (
            <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
          ) : isLean ? (
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Optional · After seeing results
        </p>
        <h3 className="text-lg font-semibold text-slate-900">{heading}</h3>
        <p className="text-sm text-slate-600">{subheading}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Honeypot anti-spam field */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="lead-website">Website</label>
          <input
            id="lead-website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="lead-email" className="block text-xs font-medium text-slate-700">
              Email address <span className="text-rose-700">*</span>
            </label>
            <input
              id="lead-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div>
            <label htmlFor="lead-company" className="block text-xs font-medium text-slate-700">
              Company name <span className="text-slate-500">(optional)</span>
            </label>
            <input
              id="lead-company"
              type="text"
              maxLength={100}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Acme AI"
              className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div>
            <label htmlFor="lead-role" className="block text-xs font-medium text-slate-700">
              Role <span className="text-slate-500">(optional)</span>
            </label>
            <input
              id="lead-role"
              type="text"
              maxLength={80}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Founder / Engineering Lead"
              className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div>
            <label htmlFor="lead-spend" className="block text-xs font-medium text-slate-700">
              Monthly LLM spend <span className="text-slate-500">(optional)</span>
            </label>
            <select
              id="lead-spend"
              value={monthlySpendBand}
              onChange={(e) => setMonthlySpendBand(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            >
              <option value="">Prefer not to say</option>
              {SPEND_BANDS.map((band) => (
                <option key={band} value={band}>
                  {band}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={alertOptIn}
            onChange={(e) => setAlertOptIn(e.target.checked)}
            className="h-4 w-4 rounded border-stone-300 accent-emerald-700"
          />
          Email me if a provider drops token prices for my stack.
        </label>

        {errorMsg && (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            {errorMsg}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <Lock className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            Email &amp; company are stripped from public links.
          </span>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              ctaLabel
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
