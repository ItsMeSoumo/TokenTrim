import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { ShieldCheck } from 'lucide-react';
import { ReportView } from '@/components/ReportView';
import { formatUsd } from '@/lib/engine/optimizer';
import { toPublicReport } from '@/lib/reports/sanitize';
import { getReportStore } from '@/lib/reports/store';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const stored = await getReportStore().getById(id);

  if (!stored) {
    return {
      title: 'Report not found — TokenTrim by Meterline',
      robots: { index: false, follow: false },
    };
  }

  const publicReport = toPublicReport(stored);
  const { totals, ctaTier } = publicReport.report;
  const title =
    ctaTier === 'already_efficient'
      ? `Already lean LLM stack — TokenTrim by Meterline`
      : `Save ${formatUsd(totals.totalSavingsAnnual)}/yr (${totals.savingsPct.toFixed(0)}% off) — TokenTrim`;
  const description =
    ctaTier === 'already_efficient'
      ? `Audited ${publicReport.lines.length} LLM workflow(s): current spend ${formatUsd(totals.currentMonthlyCost)}/mo with minimal waste.`
      : `Audited ${publicReport.lines.length} LLM workflow(s): ${formatUsd(totals.currentMonthlyCost)}/mo → ${formatUsd(totals.optimisedWithMeterlineMonthly)}/mo using downgrade, routing, caching, batch, and Meterline committed capacity.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      url: `/r/${publicReport.id}`,
      siteName: 'TokenTrim by Meterline',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

async function SharedReportContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const stored = await getReportStore().getById(id);

  if (!stored) {
    notFound();
  }

  const publicReport = toPublicReport(stored);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-5">
        <Link href="/" className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-sm font-bold text-white"
          >
            TT
          </div>
          <div>
            <span className="text-lg font-semibold tracking-tight text-slate-900">TokenTrim</span>
            <span className="ml-2 text-xs font-medium text-slate-600">by Meterline</span>
          </div>
        </Link>
        <span className="inline-flex items-center gap-1.5 text-sm text-slate-600">
          <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          Public report · PII removed
        </span>
      </header>

      <ReportView
        report={publicReport.report}
        lines={publicReport.lines}
        isPublicView
        reportId={publicReport.id}
      />

      <footer className="mt-8 text-center text-xs text-slate-600">
        Generated with deterministic pricing math on{' '}
        <span className="font-mono">{publicReport.createdAt.slice(0, 10)}</span>. Email and company
        name are never exposed on shared links.
      </footer>
    </div>
  );
}

export default function SharedReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="flex-1">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-5xl px-4 py-16 text-center text-sm text-slate-600">
            Loading shared cost audit…
          </div>
        }
      >
        <SharedReportContent params={params} />
      </Suspense>
    </main>
  );
}
