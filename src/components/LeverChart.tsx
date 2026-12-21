import { formatUsd } from '@/lib/engine/optimizer';
import type { LeverName } from '@/lib/engine/types';

interface LeverConfig {
  key: LeverName;
  label: string;
  barClass: string;
  swatchClass: string;
  note: string;
}

const LEVER_CONFIGS: readonly LeverConfig[] = [
  {
    key: 'downgrade',
    label: 'Model downgrade',
    barClass: 'bg-emerald-700',
    swatchClass: 'bg-emerald-700',
    note: 'Swap to cheapest model meeting your quality bar',
  },
  {
    key: 'routing',
    label: 'Smart routing',
    barClass: 'bg-teal-600',
    swatchClass: 'bg-teal-600',
    note: 'Send easy requests to a smaller model',
  },
  {
    key: 'caching',
    label: 'Prompt caching',
    barClass: 'bg-sky-700',
    swatchClass: 'bg-sky-700',
    note: 'Applied only to post-downgrade/routing models',
  },
  {
    key: 'batch',
    label: 'Batch pricing',
    barClass: 'bg-indigo-600',
    swatchClass: 'bg-indigo-600',
    note: '50% off async traffic (non-stackable rules respected)',
  },
  {
    key: 'committed',
    label: 'Meterline 20% committed',
    barClass: 'bg-slate-900',
    swatchClass: 'bg-slate-900',
    note: 'Flat 20% off remaining self-serve spend',
  },
];

export function LeverChart({
  leverTotals,
  totalSavingsMonthly,
}: {
  leverTotals: Record<LeverName, number>;
  totalSavingsMonthly: number;
}) {
  const safeTotal = Math.max(totalSavingsMonthly, 0);
  const maxLever = Math.max(...LEVER_CONFIGS.map((c) => leverTotals[c.key] ?? 0), 1);

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Savings contribution by lever (monthly)
          </h3>
          <p className="text-xs text-slate-600">
            Applied in strict sequence so zero savings are double-counted.
          </p>
        </div>
        <span className="font-mono text-xs font-medium text-slate-700 tabular-nums">
          Total: {formatUsd(safeTotal)}/mo
        </span>
      </div>

      {/* Stacked proportion strip */}
      {safeTotal > 0 && (
        <div
          role="img"
          aria-label={`Stacked savings bar totaling ${formatUsd(safeTotal)} per month across downgrade, routing, caching, batch, and committed capacity.`}
          className="mb-6 flex h-4 w-full overflow-hidden rounded-full bg-stone-100"
        >
          {LEVER_CONFIGS.map((cfg) => {
            const val = leverTotals[cfg.key] ?? 0;
            const pct = (val / safeTotal) * 100;
            if (pct <= 0.2) return null;
            return (
              <div
                key={cfg.key}
                style={{ width: `${pct}%` }}
                title={`${cfg.label}: ${formatUsd(val)}/mo (${pct.toFixed(1)}%)`}
                className={`${cfg.barClass} transition-all`}
              />
            );
          })}
        </div>
      )}

      {/* Individual lever rows */}
      <ul className="space-y-4">
        {LEVER_CONFIGS.map((cfg) => {
          const val = leverTotals[cfg.key] ?? 0;
          const sharePct = safeTotal > 0 ? (val / safeTotal) * 100 : 0;
          const barWidthPct = val > 0 ? Math.max((val / maxLever) * 100, 2) : 0;

          return (
            <li key={cfg.key} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`inline-block h-2.5 w-2.5 rounded-sm ${cfg.swatchClass}`}
                  />
                  <span className="font-medium text-slate-900">{cfg.label}</span>
                  <span className="hidden text-xs text-slate-600 sm:inline">— {cfg.note}</span>
                </div>
                <div className="font-mono text-sm tabular-nums">
                  <span className={val > 0 ? 'font-semibold text-slate-900' : 'text-slate-500'}>
                    {formatUsd(val)}/mo
                  </span>
                  <span className="ml-2 text-xs text-slate-600">
                    ({sharePct.toFixed(0)}%)
                  </span>
                </div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                <div
                  style={{ width: `${barWidthPct}%` }}
                  className={`h-full rounded-full ${cfg.barClass}`}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
