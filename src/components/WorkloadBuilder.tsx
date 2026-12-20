'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { formatUsd, optimizeWorkload } from '@/lib/engine/optimizer';
import type { WorkloadOptimizationReport } from '@/lib/engine/types';
import { MAX_INTAKE_INPUT_CHARS } from '@/lib/intake/prompt';
import {
  getModelsByProvider,
  MODEL_CATALOG,
  PROVIDER_META,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPE_LABELS,
} from '@/lib/models/catalog';
import type {
  InferredFieldName,
  ProviderId,
  QualityRequirement,
  TaskType,
} from '@/lib/models/types';
import {
  createEmptyWorkloadLine,
  DEFAULT_WORKLOAD_LINES,
  SAMPLE_DESCRIPTION,
  type EditableWorkloadLine,
} from './WorkloadDefaults';
import { updatePersistedWorkload, usePersistedWorkload } from './usePersistedWorkload';

const PROVIDER_IDS = Object.keys(PROVIDER_META) as ProviderId[];
const TASK_TYPES = Object.keys(TASK_TYPE_LABELS) as TaskType[];
const QUALITY_OPTIONS = Object.keys(QUALITY_REQUIREMENT_LABELS) as QualityRequirement[];

function InferredBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
      Inferred
    </span>
  );
}

export function WorkloadBuilder() {
  const { state, hydrated } = usePersistedWorkload();
  const { description, lines, needsReview } = state;
  const [isExtracting, setIsExtracting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'error' | 'warning' | 'info' | 'success';
    text: string;
  } | null>(null);
  const [report, setReport] = useState<WorkloadOptimizationReport | null>(null);

  const setDescription = (next: string) => {
    updatePersistedWorkload((prev) => ({ ...prev, description: next }));
  };

  const setLines = (
    updater: EditableWorkloadLine[] | ((prev: EditableWorkloadLine[]) => EditableWorkloadLine[])
  ) => {
    updatePersistedWorkload((prev) => ({
      ...prev,
      lines: typeof updater === 'function' ? updater(prev.lines) : updater,
    }));
  };

  const setNeedsReview = (next: boolean) => {
    updatePersistedWorkload((prev) => ({ ...prev, needsReview: next }));
  };

  const totalMonthlyRequests = useMemo(
    () => lines.reduce((sum, l) => sum + (Number.isFinite(l.requestsPerMonth) ? l.requestsPerMonth : 0), 0),
    [lines]
  );

  function updateLineField<K extends keyof EditableWorkloadLine>(
    lineId: string,
    field: K,
    value: EditableWorkloadLine[K]
  ) {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const next: EditableWorkloadLine = { ...line, [field]: value };

        // Clear the "Inferred" marker once the user explicitly edits that field.
        if (line.inferredFields.includes(field as InferredFieldName)) {
          next.inferredFields = line.inferredFields.filter((f) => f !== field);
        }

        // Keep modelId valid when provider switches.
        if (field === 'provider') {
          const providerModels = getModelsByProvider(value as ProviderId);
          if (providerModels.length > 0 && !providerModels.some((m) => m.id === line.modelId)) {
            next.modelId = providerModels[0].id;
            next.inferredFields = next.inferredFields.filter((f) => f !== 'modelId');
          }
        }
        return next;
      })
    );
    // Editing inputs invalidates a previously calculated snapshot until re-run.
    if (report) {
      setReport(null);
    }
  }

  function handleAddLine() {
    setLines((prev) => [...prev, createEmptyWorkloadLine(prev.length + 1)]);
    setReport(null);
  }

  function handleRemoveLine(lineId: string) {
    setLines((prev) => (prev.length <= 1 ? prev : prev.filter((l) => l.id !== lineId)));
    setReport(null);
  }

  function handleResetSample() {
    setDescription(SAMPLE_DESCRIPTION);
    setLines(DEFAULT_WORKLOAD_LINES);
    setNeedsReview(false);
    setReport(null);
    setStatusMessage({
      tone: 'info',
      text: 'Loaded the sample support bot + nightly ticket tagging workload.',
    });
  }

  async function handleExtractFromPlainEnglish(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = description.trim();
    if (trimmed.length < 10) {
      setStatusMessage({
        tone: 'warning',
        text: 'Please describe your workload in at least 10 characters, or edit the manual form directly below.',
      });
      return;
    }

    setIsExtracting(true);
    setStatusMessage(null);
    setReport(null);

    try {
      const response = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: trimmed }),
      });

      const data = (await response.json()) as {
        lines?: EditableWorkloadLine[];
        message?: string;
        meta?: { model?: string; rateRemaining?: number };
      };

      if (!response.ok || !Array.isArray(data.lines) || data.lines.length === 0) {
        setStatusMessage({
          tone: 'warning',
          text:
            data.message ??
            'AI extraction is unavailable right now. Please fill in or edit the manual form below.',
        });
        return;
      }

      setLines(data.lines);
      setNeedsReview(true);
      setStatusMessage({
        tone: 'success',
        text: `Extracted ${data.lines.length} workload line${data.lines.length > 1 ? 's' : ''}. Review any amber "Inferred" fields below before calculating savings.`,
      });
    } catch {
      setStatusMessage({
        tone: 'error',
        text: 'Network error while calling AI intake. Your manual form is ready below.',
      });
    } finally {
      setIsExtracting(false);
    }
  }

  function handleCalculate() {
    // Validate numeric sanity before calling the deterministic engine.
    for (const line of lines) {
      if (
        !Number.isFinite(line.requestsPerMonth) ||
        line.requestsPerMonth < 1 ||
        !Number.isFinite(line.avgInputTokens) ||
        line.avgInputTokens < 1 ||
        !Number.isFinite(line.avgOutputTokens) ||
        line.avgOutputTokens < 1
      ) {
        setStatusMessage({
          tone: 'error',
          text: `Please enter positive numbers for requests and token counts in "${line.label}".`,
        });
        return;
      }
    }

    const result = optimizeWorkload(lines);
    setNeedsReview(false);
    setReport(result);
    setStatusMessage(null);
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-10 flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-5">
        <div className="flex items-center gap-2.5">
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
        </div>
        <div className="flex items-center gap-4 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            No login required
          </span>
          <span className="hidden sm:inline text-stone-300">|</span>
          <span className="hidden sm:inline">{MODEL_CATALOG.length} verified models · 7 providers</span>
        </div>
      </header>

      {/* Hero */}
      <section className="mb-10 max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Cut your LLM API bill without guessing.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-700 sm:text-lg">
          Describe your workload in plain English or fill in the form. TokenTrim runs deterministic math
          across downgrade, smart routing, prompt caching, batch pricing, and Meterline&apos;s 20% committed
          capacity — zero AI in the calculations.
        </p>
      </section>

      {/* Step 1: Plain-English Intake */}
      <section
        aria-labelledby="intake-heading"
        className="mb-8 rounded-2xl border border-stone-200 bg-white p-6 shadow-xs"
      >
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="intake-heading" className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Sparkles className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              1. Describe your workload in plain English
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Optional shortcut: Gemini extracts structured fields for you to review before any cost is calculated.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDescription(SAMPLE_DESCRIPTION)}
            className="rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-stone-100"
          >
            Try example prompt
          </button>
        </div>

        <form onSubmit={handleExtractFromPlainEnglish} className="space-y-3">
          <div>
            <label htmlFor="plain-english-intake" className="sr-only">
              Plain-English LLM workload description
            </label>
            <textarea
              id="plain-english-intake"
              rows={3}
              maxLength={MAX_INTAKE_INPUT_CHARS}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={SAMPLE_DESCRIPTION}
              className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-600 font-mono">
              {description.length} / {MAX_INTAKE_INPUT_CHARS} chars · Rate-limited &amp; capped at $5/day
            </span>
            <button
              type="submit"
              disabled={isExtracting}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Extracting fields…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Extract workload
                </>
              )}
            </button>
          </div>
        </form>

        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
              statusMessage.tone === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : statusMessage.tone === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : statusMessage.tone === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-stone-200 bg-stone-50 text-slate-800'
            }`}
          >
            {statusMessage.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}
      </section>

      {/* Step 2: Review & Edit Structured Workload Lines */}
      <section aria-labelledby="workload-heading" className="mb-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="workload-heading" className="text-lg font-semibold text-slate-900">
              2. Review &amp; edit workload lines
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              {lines.length} line{lines.length > 1 ? 's' : ''} ·{' '}
              {totalMonthlyRequests.toLocaleString('en-US')} total requests/mo ·{' '}
              <span className="text-emerald-800 font-medium">
                {hydrated ? 'Saved automatically in your browser' : 'Loading saved form…'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetSample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-stone-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset sample
            </button>
            <button
              type="button"
              onClick={handleAddLine}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add workflow
            </button>
          </div>
        </div>

        {needsReview && (
          <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <strong>Review before calculating:</strong> Fields highlighted with{' '}
            <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-xs font-medium">Inferred</span>{' '}
            were estimated by Gemini. Edit anything that looks off, then click &ldquo;Calculate savings&rdquo;.
          </div>
        )}

        <div className="space-y-5">
          {lines.map((line, index) => {
            const providerModels = getModelsByProvider(line.provider);
            const hasInferred = (f: InferredFieldName) => line.inferredFields.includes(f);
            return (
              <article
                key={line.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
                  <div className="flex flex-1 items-center gap-2 min-w-[200px]">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-stone-100 font-mono text-xs font-semibold text-slate-700">
                      {index + 1}
                    </span>
                    <label htmlFor={`${line.id}-label`} className="sr-only">
                      Workflow {index + 1} name
                    </label>
                    <input
                      id={`${line.id}-label`}
                      type="text"
                      value={line.label}
                      onChange={(e) => updateLineField(line.id, 'label', e.target.value)}
                      className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-base font-semibold text-slate-900 hover:border-stone-200 focus:border-emerald-700 focus:bg-white focus:outline-none"
                    />
                  </div>
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(line.id)}
                      aria-label={`Remove ${line.label}`}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>

                {line.inferenceNotes && (
                  <p className="mb-4 rounded-lg bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                    <strong>AI note:</strong> {line.inferenceNotes}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Provider */}
                  <div>
                    <label htmlFor={`${line.id}-provider`} className="block text-xs font-medium text-slate-700">
                      Provider
                      <InferredBadge show={hasInferred('provider')} />
                    </label>
                    <select
                      id={`${line.id}-provider`}
                      value={line.provider}
                      onChange={(e) => updateLineField(line.id, 'provider', e.target.value as ProviderId)}
                      className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                    >
                      {PROVIDER_IDS.map((pid) => (
                        <option key={pid} value={pid}>
                          {PROVIDER_META[pid].name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Model */}
                  <div>
                    <label htmlFor={`${line.id}-model`} className="block text-xs font-medium text-slate-700">
                      Current model
                      <InferredBadge show={hasInferred('modelId')} />
                    </label>
                    <select
                      id={`${line.id}-model`}
                      value={line.modelId}
                      onChange={(e) => updateLineField(line.id, 'modelId', e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                    >
                      {providerModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (${m.inputPricePer1M}/${m.outputPricePer1M})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Task Type */}
                  <div>
                    <label htmlFor={`${line.id}-task`} className="block text-xs font-medium text-slate-700">
                      Task type
                      <InferredBadge show={hasInferred('taskType')} />
                    </label>
                    <select
                      id={`${line.id}-task`}
                      value={line.taskType}
                      onChange={(e) => updateLineField(line.id, 'taskType', e.target.value as TaskType)}
                      className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                    >
                      {TASK_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {TASK_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Quality Requirement */}
                  <div>
                    <label htmlFor={`${line.id}-quality`} className="block text-xs font-medium text-slate-700">
                      Quality bar
                      <InferredBadge show={hasInferred('qualityRequirement')} />
                    </label>
                    <select
                      id={`${line.id}-quality`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateLineField(line.id, 'qualityRequirement', e.target.value as QualityRequirement)
                      }
                      className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                    >
                      {QUALITY_OPTIONS.map((q) => (
                        <option key={q} value={q}>
                          {QUALITY_REQUIREMENT_LABELS[q]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Requests per month */}
                  <div>
                    <label htmlFor={`${line.id}-requests`} className="block text-xs font-medium text-slate-700">
                      Requests / month
                      <InferredBadge show={hasInferred('requestsPerMonth')} />
                    </label>
                    <input
                      id={`${line.id}-requests`}
                      type="number"
                      min={1}
                      max={500_000_000}
                      value={line.requestsPerMonth}
                      onChange={(e) =>
                        updateLineField(line.id, 'requestsPerMonth', Math.max(0, Number(e.target.value)))
                      }
                      className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                    />
                  </div>

                  {/* Avg input tokens */}
                  <div>
                    <label htmlFor={`${line.id}-input-tokens`} className="block text-xs font-medium text-slate-700">
                      Avg input tokens / req
                      <InferredBadge show={hasInferred('avgInputTokens')} />
                    </label>
                    <input
                      id={`${line.id}-input-tokens`}
                      type="number"
                      min={1}
                      max={2_000_000}
                      value={line.avgInputTokens}
                      onChange={(e) =>
                        updateLineField(line.id, 'avgInputTokens', Math.max(0, Number(e.target.value)))
                      }
                      className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                    />
                  </div>

                  {/* Avg output tokens */}
                  <div>
                    <label htmlFor={`${line.id}-output-tokens`} className="block text-xs font-medium text-slate-700">
                      Avg output tokens / req
                      <InferredBadge show={hasInferred('avgOutputTokens')} />
                    </label>
                    <input
                      id={`${line.id}-output-tokens`}
                      type="number"
                      min={1}
                      max={500_000}
                      value={line.avgOutputTokens}
                      onChange={(e) =>
                        updateLineField(line.id, 'avgOutputTokens', Math.max(0, Number(e.target.value)))
                      }
                      className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                    />
                  </div>

                  {/* Repeated prefix share & Batch share summary */}
                  <div className="space-y-3">
                    <div>
                      <label htmlFor={`${line.id}-prefix`} className="flex justify-between text-xs font-medium text-slate-700">
                        <span>
                          Repeated prefix
                          <InferredBadge show={hasInferred('repeatedPrefixShare')} />
                        </span>
                        <span className="font-mono text-slate-900">
                          {Math.round(line.repeatedPrefixShare * 100)}%
                        </span>
                      </label>
                      <input
                        id={`${line.id}-prefix`}
                        type="range"
                        min={0}
                        max={95}
                        step={5}
                        value={Math.round(line.repeatedPrefixShare * 100)}
                        onChange={(e) =>
                          updateLineField(line.id, 'repeatedPrefixShare', Number(e.target.value) / 100)
                        }
                        className="mt-1 w-full accent-emerald-700"
                      />
                    </div>
                    <div>
                      <label htmlFor={`${line.id}-batch`} className="flex justify-between text-xs font-medium text-slate-700">
                        <span>
                          Can wait up to 24h
                          <InferredBadge show={hasInferred('batchEligibleShare')} />
                        </span>
                        <span className="font-mono text-slate-900">
                          {Math.round(line.batchEligibleShare * 100)}%
                        </span>
                      </label>
                      <input
                        id={`${line.id}-batch`}
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={Math.round(line.batchEligibleShare * 100)}
                        onChange={(e) =>
                          updateLineField(line.id, 'batchEligibleShare', Number(e.target.value) / 100)
                        }
                        className="mt-1 w-full accent-emerald-700"
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-slate-600">
            Pricing verified on <span className="font-mono">2026-12-18</span> against official provider docs.
          </p>
          <button
            type="button"
            onClick={handleCalculate}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
          >
            {needsReview ? 'Confirm & calculate savings' : 'Calculate savings'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Deterministic Instant Results Preview (expanded into full Results + Charts + Share URL on Day 4) */}
      {report && (
        <section
          aria-labelledby="preview-heading"
          className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h2 id="preview-heading" className="text-lg font-semibold text-slate-900">
              Instant cost breakdown
            </h2>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
              Deterministic · zero double-counting
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-600">
                Current monthly spend
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900">
                {formatUsd(report.totals.currentMonthlyCost)}
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-600">
                Optimised monthly (with Meterline)
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-800">
                {formatUsd(report.totals.optimisedWithMeterlineMonthly)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-emerald-900">
                Potential annual savings
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-800">
                {formatUsd(report.totals.totalSavingsAnnual)}
                <span className="ml-2 text-sm font-semibold">({report.totals.savingsPct.toFixed(0)}%)</span>
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2 border-t border-stone-100 pt-4 text-sm">
            {report.lines.map((item) => (
              <div
                key={item.line.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-stone-50 px-4 py-3"
              >
                <div>
                  <span className="font-semibold text-slate-900">{item.line.label}</span>
                  <span className="mx-2 text-slate-400">·</span>
                  <span className="text-slate-700">
                    {item.currentModel.name} → {item.recommendedModel.name}
                  </span>
                  <p className="mt-0.5 text-xs text-slate-600">{item.summaryReason}</p>
                </div>
                <span className="font-mono font-semibold text-emerald-800">
                  Save {formatUsd(item.totalSavingsMonthly)}/mo
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
