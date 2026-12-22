'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  PhoneCall,
  Share2,
  ShieldCheck,
  TrendingDown,
} from 'lucide-react';
import { formatUsd } from '@/lib/engine/optimizer';
import type { WorkloadOptimizationReport } from '@/lib/engine/types';
import { TASK_TYPE_LABELS } from '@/lib/models/catalog';
import type { ModelTier, WorkloadLineInput } from '@/lib/models/types';
import { LeverChart } from './LeverChart';
import { LeadCaptureForm } from './LeadCaptureForm';

function TierBadge({ tier }: { tier: ModelTier }) {
  const styles: Record<ModelTier, string> = {
    frontier: 'bg-slate-900 text-white',
    strong: 'bg-emerald-100 text-emerald-900',
    efficient: 'bg-sky-100 text-sky-900',
  };
  const label = tier === 'frontier' ? 'Frontier' : tier === 'strong' ? 'Strong' : 'Efficient';
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${styles[tier]}`}>
      {label}
    </span>
  );
}

export function ReportView({
  report,
  lines,
  isPublicView = false,
  reportId,
}: {
  report: WorkloadOptimizationReport;
  lines: WorkloadLineInput[];
  isPublicView?: boolean;
  reportId?: string;
}) {
  const [shareUrl, setShareUrl] = useState<string | null>(
    reportId ? `/r/${reportId}` : null
  );
  const [isCreatingShare, setIsCreatingShare] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { totals, ctaTier } = report;
  const selfServeMonthlySavings = totals.currentMonthlyCost - totals.optimisedSelfServeMonthly;

  async function handleCreateShareLink() {
    setIsCreatingShare(true);
    setShareError(null);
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

      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines: cleanLines }),
      });
      const data = (await res.json()) as { url?: string; message?: string };
      if (!res.ok || !data.url) {
        setShareError(data.message ?? 'Could not create shareable link. Please try again.');
        return;
      }
      setShareUrl(data.url);
    } catch {
      setShareError('Network error while creating shareable link.');
    } finally {
      setIsCreatingShare(false);
    }
  }

  async function handleCopyLink() {
    if (!shareUrl || typeof window === 'undefined') return;
    const absoluteUrl = `${window.location.origin}${shareUrl}`;
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareError('Could not copy automatically — please copy the URL from the link below.');
    }
  }

  const tweetText = encodeURIComponent(
    ctaTier === 'already_efficient'
      ? `Checked my LLM API bill on TokenTrim by Meterline — turns out our stack is already lean.`
      : `Just audited our LLM API stack on TokenTrim by Meterline: potential savings of ${formatUsd(
          totals.totalSavingsAnnual
        )}/yr (${totals.savingsPct.toFixed(0)}% off) without double-counting.`
  );
  const absoluteShareUrl =
    shareUrl && typeof window !== 'undefined' ? `${window.location.origin}${shareUrl}` : '';
  const xShareHref = shareUrl
    ? `https://twitter.com/intent/tweet?text=${tweetText}&url=${encodeURIComponent(absoluteShareUrl)}`
    : '#';

  return (
    <section
      aria-labelledby="results-heading"
      className="space-y-6 rounded-3xl border border-stone-200 bg-stone-50/70 p-5 sm:p-8"
    >
      {/* Top Privacy / Share Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="results-heading" className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {isPublicView ? 'Shared LLM Cost Audit' : 'Your Cost Breakdown'}
            </h2>
            {isPublicView && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-900">
                <Lock className="h-3 w-3" aria-hidden="true" />
                PII stripped
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Deterministic math · Pricing verified <span className="font-mono">{report.pricingCheckedDate}</span> · Zero AI in calculations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isPublicView ? (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              Run your own audit
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : !shareUrl ? (
            <button
              type="button"
              onClick={handleCreateShareLink}
              disabled={isCreatingShare}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {isCreatingShare ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Creating link…
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Create shareable link
                </>
              )}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-stone-100"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    Copied link
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy link
                  </>
                )}
              </button>
              <Link
                href={shareUrl}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-700 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100"
              >
                Open public URL
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <a
                href={xShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                Share on X
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </>
          )}
        </div>
      </div>

      {shareError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
          {shareError}
        </p>
      )}

      {shareUrl && !isPublicView && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950">
          <span>
            Public report ready (email &amp; company name excluded):{' '}
            <Link href={shareUrl} className="font-mono font-semibold underline">
              {shareUrl}
            </Link>
          </span>
          <span className="text-emerald-800">Includes dynamic Open Graph preview card</span>
        </div>
      )}

      {/* Headline KPI Band */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Current monthly spend
          </p>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-4xl">
            {formatUsd(totals.currentMonthlyCost)}
          </p>
          <p className="mt-2 text-xs text-slate-600">
            {formatUsd(totals.currentMonthlyCost * 12)}/year at published list prices
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Optimised monthly spend
          </p>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-emerald-800 tabular-nums sm:text-4xl">
            {formatUsd(totals.optimisedWithMeterlineMonthly)}
          </p>
          <p className="mt-2 text-xs text-slate-600">
            Self-serve: <span className="font-mono font-medium">{formatUsd(totals.optimisedSelfServeMonthly)}/mo</span> · Meterline 20% off applied last
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-700 bg-emerald-800 p-5 text-white sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-100">
              Potential annual savings
            </p>
            {totals.savingsPct > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-white">
                <TrendingDown className="h-3 w-3" aria-hidden="true" />
                {totals.savingsPct.toFixed(0)}%
              </span>
            )}
          </div>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
            {formatUsd(totals.totalSavingsAnnual)}
          </p>
          <p className="mt-2 text-xs text-emerald-100">
            {formatUsd(totals.totalSavingsMonthly)}/mo total · {formatUsd(selfServeMonthlySavings)}/mo self-serve alone
          </p>
        </div>
      </div>

      {/* Honest Threshold CTA Banner */}
      {ctaTier === 'enterprise_meterline' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-900 p-5 text-white sm:p-6">
          <div className="max-w-2xl space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
              High-savings workload ({formatUsd(totals.totalSavingsMonthly)}/mo)
            </p>
            <h3 className="text-lg font-semibold">
              Capture this without rebuilding your routing stack
            </h3>
            <p className="text-sm text-slate-300">
              Meterline&apos;s gateway automates prompt routing, fallback retries, and adds a flat 20% committed-capacity discount on top of your optimized self-serve bill ({formatUsd(totals.committedSavingsMonthly)}/mo extra).
            </p>
          </div>
          <Link
            href={isPublicView ? '/#save-report' : '#save-report'}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Book a 15-min Meterline call
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      {ctaTier === 'already_efficient' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-300 bg-white p-5 sm:p-6">
          <div className="max-w-2xl space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-800">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Honest check: already lean
            </p>
            <h3 className="text-base font-semibold text-slate-900">
              Your setup saves less than $50/month — we won&apos;t invent fake savings.
            </h3>
            <p className="text-sm text-slate-600">
              You&apos;re already close to the lowest-cost models for your quality bar. Get notified if any provider drops token prices for your stack.
            </p>
          </div>
          <Link
            href={isPublicView ? '/#save-report' : '#save-report'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-stone-50 px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-stone-100"
          >
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            Notify me when prices drop
          </Link>
        </div>
      )}

      {/* Lever Contribution Chart */}
      <LeverChart
        leverTotals={report.leverTotals}
        totalSavingsMonthly={totals.totalSavingsMonthly}
      />

      {/* Per-Line Breakdown & Top 3 Model Comparisons */}
      <div className="space-y-5">
        <h3 className="text-base font-semibold text-slate-900">
          Per-workflow breakdown &amp; top 3 model options
        </h3>

        {report.lines.map((item) => (
          <article
            key={item.line.id}
            className="overflow-hidden rounded-2xl border border-stone-200 bg-white"
          >
            {/* Card Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 p-5 sm:p-6">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-semibold text-slate-900">{item.line.label}</h4>
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                    {TASK_TYPE_LABELS[item.line.taskType]}
                  </span>
                  <span className="font-mono text-xs text-slate-600">
                    {item.line.requestsPerMonth.toLocaleString('en-US')} reqs/mo
                  </span>
                </div>
                <p className="text-sm text-slate-700">
                  <span className="font-medium">{item.currentModel.name}</span>{' '}
                  <span className="font-mono text-xs text-slate-600">
                    ({formatUsd(item.currentMonthlyCost)}/mo)
                  </span>{' '}
                  <span className="mx-1.5 text-slate-400">→</span>
                  <span className="font-semibold text-emerald-800">{item.recommendedModel.name}</span>
                  {item.routingPlan.enabled && item.routingPlan.routerModelName && (
                    <span className="text-slate-700">
                      {' '}
                      + {Math.round(item.routingPlan.easyShare * 100)}% routed to{' '}
                      <span className="font-semibold">{item.routingPlan.routerModelName}</span>
                    </span>
                  )}
                </p>
                <p className="text-xs text-slate-600">{item.summaryReason}</p>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-mono text-xl font-bold text-emerald-800 tabular-nums">
                  {item.totalSavingsMonthly > 0.01
                    ? `−${formatUsd(item.totalSavingsMonthly)}/mo`
                    : '$0/mo'}
                </p>
                <p className="font-mono text-xs text-slate-600 tabular-nums">
                  {item.savingsPct.toFixed(0)}% lower · {formatUsd(item.totalSavingsAnnual)}/yr
                </p>
              </div>
            </div>

            {/* Top 3 Model Options */}
            <div className="p-5 sm:p-6">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                Top {item.topOptions.length} eligible models (with your caching &amp; batch settings)
              </p>

              {/* Responsive table on md+, cards on mobile */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-xs font-medium text-slate-600">
                      <th className="py-2 pr-4">Model</th>
                      <th className="py-2 pr-4">Quality Tier</th>
                      <th className="py-2 pr-4 text-right">List / mo</th>
                      <th className="py-2 pr-4 text-right">Optimised / mo</th>
                      <th className="py-2 pr-4">Trade-off</th>
                      <th className="py-2 text-right">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {item.topOptions.map((opt) => (
                      <tr key={opt.modelId} className={opt.isRecommended ? 'bg-emerald-50/50' : ''}>
                        <td className="py-3 pr-4">
                          <div className="font-semibold text-slate-900">
                            {opt.modelName}
                            {opt.isRecommended && (
                              <span className="ml-2 rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-semibold text-white">
                                Pick
                              </span>
                            )}
                            {opt.isCurrent && (
                              <span className="ml-2 rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-semibold text-slate-800">
                                Current
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-600">{opt.providerName}</div>
                        </td>
                        <td className="py-3 pr-4">
                          <TierBadge tier={opt.qualityTier} />
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {formatUsd(opt.baselineMonthlyCost)}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatUsd(opt.optimizedMonthlyCost)}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-700 max-w-xs">{opt.tradeOff}</td>
                        <td className="py-3 text-right">
                          <a
                            href={opt.pricingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 underline hover:text-emerald-950"
                          >
                            Pricing
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile stacked cards */}
              <div className="space-y-2.5 md:hidden">
                {item.topOptions.map((opt) => (
                  <div
                    key={opt.modelId}
                    className={`rounded-xl border p-3.5 text-sm ${
                      opt.isRecommended ? 'border-emerald-300 bg-emerald-50/50' : 'border-stone-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{opt.modelName}</p>
                        <p className="text-xs text-slate-600">{opt.providerName}</p>
                      </div>
                      <TierBadge tier={opt.qualityTier} />
                    </div>
                    <div className="mt-2 flex items-baseline justify-between font-mono text-xs tabular-nums">
                      <span className="text-slate-600">List: {formatUsd(opt.baselineMonthlyCost)}</span>
                      <span className="text-sm font-bold text-slate-900">
                        {formatUsd(opt.optimizedMonthlyCost)}/mo
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-700">{opt.tradeOff}</p>
                  </div>
                ))}
              </div>

              {/* Expandable Sequential Waterfall Proof */}
              <details className="mt-4 rounded-xl border border-stone-200 bg-stone-50/60 p-3.5 text-xs">
                <summary className="cursor-pointer font-semibold text-slate-800">
                  Show sequential math proof (why nothing is double-counted)
                </summary>
                <ol className="mt-3 space-y-2 border-t border-stone-200 pt-3">
                  {item.waterfall.map((step, idx) => (
                    <li
                      key={step.lever}
                      className="flex flex-wrap items-baseline justify-between gap-2"
                    >
                      <div className="max-w-xl">
                        <span className="font-mono font-semibold text-slate-900">
                          {idx + 1}. {step.label}
                        </span>
                        <span className="ml-2 text-slate-600">{step.explanation}</span>
                      </div>
                      <div className="font-mono tabular-nums text-slate-900">
                        <span className="text-emerald-800">−{formatUsd(step.savingsMonthly)}</span>
                        <span className="mx-1.5 text-slate-400">→</span>
                        <span>{formatUsd(step.remainingMonthly)}/mo</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </details>
            </div>
          </article>
        ))}
      </div>

      {/* Optional Post-Results Lead Capture & Report Save Form */}
      {!isPublicView && (
        <LeadCaptureForm
          ctaTier={ctaTier}
          totalSavingsMonthly={totals.totalSavingsMonthly}
          lines={lines}
          existingReportId={shareUrl ? shareUrl.replace(/^\/r\//, '') : null}
          onReportCreated={(url) => setShareUrl(url)}
        />
      )}
    </section>
  );
}
