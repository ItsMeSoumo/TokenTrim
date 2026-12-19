import { getModelById, MODEL_CATALOG, TASK_TYPE_LABELS } from '../models/catalog';
import type { ModelSpec, ModelTier, QualityRequirement, TaskType, WorkloadLineInput } from '../models/types';
import {
  calculateBaseMonthlyCost,
  calculateModelCostWithCacheAndBatch,
  getEligibleModels,
  METERLINE_COMMITTED_DISCOUNT,
  ROUTING_SPLITS_BY_TASK,
} from './pricing';
import type {
  CtaTier,
  LeverName,
  LeverStep,
  LineOptimizationResult,
  ModelOptionComparison,
  RoutingPlan,
  WorkloadOptimizationReport,
} from './types';

export const PRICING_CHECKED_DATE = '2026-12-18';
export const HIGH_SAVINGS_THRESHOLD_MONTHLY = 1000;
export const LOW_SAVINGS_THRESHOLD_MONTHLY = 50;

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildTradeOffNote(candidate: ModelSpec, current: ModelSpec, tier: ModelTier): string {
  if (candidate.id === current.id) {
    return 'Your current baseline model; zero migration effort.';
  }
  const tierLabel =
    tier === 'frontier' ? 'frontier quality' : tier === 'strong' ? 'strong production quality' : 'efficient tier';
  const sameProvider = candidate.provider === current.provider;
  const migrationHint = sameProvider
    ? 'same-provider drop-in swap'
    : `cross-provider switch to ${candidate.providerName}`;
  const cacheHint =
    candidate.cacheReadPricePer1M !== null
      ? 'supports prompt caching'
      : 'no serverless cache discount';
  return `${tierLabel}, ${migrationHint}, ${cacheHint}.`;
}

function chooseRecommendedModel(
  line: WorkloadLineInput,
  currentModel: ModelSpec,
  eligibleModels: ModelSpec[]
): ModelSpec {
  const currentBase = calculateBaseMonthlyCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  // Sort eligible models by standard uncached/non-batch list cost first
  // so downgrade choices don't get confused with caching/batch levers.
  const sortedByBase = [...eligibleModels].sort((a, b) => {
    const costA = calculateBaseMonthlyCost(a, line.requestsPerMonth, line.avgInputTokens, line.avgOutputTokens);
    const costB = calculateBaseMonthlyCost(b, line.requestsPerMonth, line.avgInputTokens, line.avgOutputTokens);
    return costA - costB;
  });

  const cheapest = sortedByBase[0];
  if (!cheapest) {
    return currentModel;
  }

  const cheapestBase = calculateBaseMonthlyCost(
    cheapest,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  // Never recommend an *upgrade* that costs more than the user's current model.
  return cheapestBase < currentBase ? cheapest : currentModel;
}

function chooseRoutingPlan(
  line: WorkloadLineInput,
  targetModel: ModelSpec,
  catalog: readonly ModelSpec[]
): { plan: RoutingPlan; routerModel: ModelSpec | null } {
  if (line.qualityRequirement === 'must_stay_frontier') {
    return {
      plan: {
        enabled: false,
        easyShare: 0,
        routerModelId: null,
        routerModelName: null,
        reason: 'Disabled because this workload must stay on frontier models.',
      },
      routerModel: null,
    };
  }

  if (line.qualityRequirement === 'cheapest_that_works') {
    return {
      plan: {
        enabled: false,
        easyShare: 0,
        routerModelId: null,
        routerModelName: null,
        reason: 'Already downgraded to the cheapest eligible model; no extra routing savings counted.',
      },
      routerModel: null,
    };
  }

  // For 'good_enough', route easy requests to the cheapest eligible model in the catalog
  // (which respects MODEL_TIERS exclusions — e.g. agentic stays at 'strong', code excludes 3B/8B).
  const routerCandidates = getEligibleModels(line.taskType, 'cheapest_that_works', catalog).sort((a, b) => {
    return (
      calculateBaseMonthlyCost(a, line.requestsPerMonth, line.avgInputTokens, line.avgOutputTokens) -
      calculateBaseMonthlyCost(b, line.requestsPerMonth, line.avgInputTokens, line.avgOutputTokens)
    );
  });

  const routerModel = routerCandidates[0];
  if (!routerModel || routerModel.id === targetModel.id) {
    return {
      plan: {
        enabled: false,
        easyShare: 0,
        routerModelId: null,
        routerModelName: null,
        reason: 'No cheaper eligible model exists for routing on this task type.',
      },
      routerModel: null,
    };
  }

  const targetBase = calculateBaseMonthlyCost(
    targetModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );
  const routerBase = calculateBaseMonthlyCost(
    routerModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  if (routerBase >= targetBase) {
    return {
      plan: {
        enabled: false,
        easyShare: 0,
        routerModelId: null,
        routerModelName: null,
        reason: 'Selected target model is already as cheap as or cheaper than the router candidate.',
      },
      routerModel: null,
    };
  }

  const split = ROUTING_SPLITS_BY_TASK[line.taskType];
  return {
    plan: {
      enabled: true,
      easyShare: split.easyShare,
      routerModelId: routerModel.id,
      routerModelName: routerModel.name,
      reason: `Route ${Math.round(split.easyShare * 100)}% of easy ${TASK_TYPE_LABELS[line.taskType].toLowerCase()} requests to ${routerModel.name}. ${split.rationale}`,
    },
    routerModel,
  };
}

/**
 * Deterministically calculates monthly/annual savings for one workload line.
 *
 * Strict lever order (zero double-counting):
 * 1. Model downgrade (standard list cost comparison)
 * 2. Smart routing (applied to post-downgrade target model)
 * 3. Prompt caching (applied to post-downgrade, post-routing models)
 * 4. Batch pricing (applied to post-caching cost, respecting non-stackable rules)
 * 5. Meterline committed capacity (flat 20% off remaining self-serve spend)
 */
export function optimizeWorkloadLine(
  line: WorkloadLineInput,
  catalog: readonly ModelSpec[] = MODEL_CATALOG
): LineOptimizationResult {
  const currentModel = getModelById(line.modelId) ?? catalog.find((m) => m.id === line.modelId);
  if (!currentModel) {
    throw new Error(`Model not found in catalog: ${line.modelId}`);
  }

  const eligibleModels = getEligibleModels(line.taskType, line.qualityRequirement, catalog);
  const recommendedModel = chooseRecommendedModel(line, currentModel, eligibleModels);

  // Step 0: Baseline spend on user's current model (uncached, non-batch, no routing).
  const currentMonthlyCost = calculateBaseMonthlyCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  // Step 1: Model downgrade (apples-to-apples base list cost).
  const costAfterDowngrade = calculateBaseMonthlyCost(
    recommendedModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );
  const downgradeSavingsMonthly = Math.max(0, currentMonthlyCost - costAfterDowngrade);

  // Step 2: Smart routing on post-downgrade target model.
  const { plan: routingPlan, routerModel } = chooseRoutingPlan(line, recommendedModel, catalog);
  const primaryShare = routingPlan.enabled && routerModel ? 1 - routingPlan.easyShare : 1;
  const routerShare = routingPlan.enabled && routerModel ? routingPlan.easyShare : 0;

  const primaryMix = calculateModelCostWithCacheAndBatch(
    recommendedModel,
    line.requestsPerMonth * primaryShare,
    line.avgInputTokens,
    line.avgOutputTokens,
    line.repeatedPrefixShare,
    line.batchEligibleShare
  );

  const routerMix =
    routingPlan.enabled && routerModel
      ? calculateModelCostWithCacheAndBatch(
          routerModel,
          line.requestsPerMonth * routerShare,
          line.avgInputTokens,
          line.avgOutputTokens,
          line.repeatedPrefixShare,
          line.batchEligibleShare
        )
      : null;

  const costAfterRouting = primaryMix.baseCost + (routerMix?.baseCost ?? 0);
  const routingSavingsMonthly = Math.max(0, costAfterDowngrade - costAfterRouting);

  // Step 3: Prompt caching applied to post-downgrade, post-routing traffic.
  const costAfterCaching = primaryMix.afterCacheCost + (routerMix?.afterCacheCost ?? 0);
  const cachingSavingsMonthly = Math.max(0, costAfterRouting - costAfterCaching);

  // Step 4: Batch pricing applied to post-caching traffic (respecting non-stackable rules).
  const costAfterBatch = primaryMix.afterBatchCost + (routerMix?.afterBatchCost ?? 0);
  const batchSavingsMonthly = Math.max(0, costAfterCaching - costAfterBatch);

  const optimisedSelfServeMonthly = costAfterBatch;

  // Step 5: Meterline committed capacity discount (flat 20% off remaining spend).
  const optimisedWithMeterlineMonthly = optimisedSelfServeMonthly * (1 - METERLINE_COMMITTED_DISCOUNT);
  const committedSavingsMonthly = optimisedSelfServeMonthly - optimisedWithMeterlineMonthly;

  const totalSavingsMonthly = currentMonthlyCost - optimisedWithMeterlineMonthly;
  const savingsPct = currentMonthlyCost > 0 ? (totalSavingsMonthly / currentMonthlyCost) * 100 : 0;

  const waterfall: LeverStep[] = [
    {
      lever: 'downgrade',
      label: 'Model downgrade',
      savingsMonthly: roundCurrency(downgradeSavingsMonthly),
      remainingMonthly: roundCurrency(costAfterDowngrade),
      explanation:
        downgradeSavingsMonthly > 0.01
          ? `Switch from ${currentModel.name} to ${recommendedModel.name} while meeting your "${line.qualityRequirement.replaceAll('_', ' ')}" bar.`
          : `${currentModel.name} is already the lowest-cost eligible model for this quality bar.`,
    },
    {
      lever: 'routing',
      label: 'Smart routing',
      savingsMonthly: roundCurrency(routingSavingsMonthly),
      remainingMonthly: roundCurrency(costAfterRouting),
      explanation: routingPlan.reason,
    },
    {
      lever: 'caching',
      label: 'Prompt caching',
      savingsMonthly: roundCurrency(cachingSavingsMonthly),
      remainingMonthly: roundCurrency(costAfterCaching),
      explanation:
        cachingSavingsMonthly > 0.01
          ? `Applied to the post-downgrade/routing model mix (${Math.round(line.repeatedPrefixShare * 100)}% repeated prefix, 95% assumed hit rate).`
          : 'No additional prompt-caching savings (prefix too short, 0% repeated, or unsupported by target endpoint).',
    },
    {
      lever: 'batch',
      label: 'Batch pricing',
      savingsMonthly: roundCurrency(batchSavingsMonthly),
      remainingMonthly: roundCurrency(optimisedSelfServeMonthly),
      explanation: primaryMix.batchNote,
    },
    {
      lever: 'committed',
      label: 'Meterline 20% committed',
      savingsMonthly: roundCurrency(committedSavingsMonthly),
      remainingMonthly: roundCurrency(optimisedWithMeterlineMonthly),
      explanation:
        'Flat 20% Meterline committed-use discount applied last on remaining spend (never double-counted against list price).',
    },
  ];

  // Top 3 eligible model comparisons ranked by optimized monthly cost.
  const topOptions: ModelOptionComparison[] = eligibleModels
    .map((candidate) => {
      const candidateMix = calculateModelCostWithCacheAndBatch(
        candidate,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
        line.repeatedPrefixShare,
        line.batchEligibleShare
      );
      const tier = candidate.tiersByTask[line.taskType] ?? 'strong';
      return {
        modelId: candidate.id,
        modelName: candidate.name,
        provider: candidate.provider,
        providerName: candidate.providerName,
        qualityTier: tier,
        baselineMonthlyCost: roundCurrency(candidateMix.baseCost),
        optimizedMonthlyCost: roundCurrency(candidateMix.afterBatchCost),
        savingsVsCurrentMonthly: roundCurrency(Math.max(0, currentMonthlyCost - candidateMix.afterBatchCost)),
        isCurrent: candidate.id === currentModel.id,
        isRecommended: candidate.id === recommendedModel.id,
        tradeOff: buildTradeOffNote(candidate, currentModel, tier),
        benchmarkNote: candidate.benchmarkNote,
        pricingUrl: candidate.pricingUrl,
      };
    })
    .sort((a, b) => a.optimizedMonthlyCost - b.optimizedMonthlyCost)
    .slice(0, 3);

  const summaryReason = buildSummaryReason(
    currentModel,
    recommendedModel,
    routingPlan,
    downgradeSavingsMonthly,
    cachingSavingsMonthly,
    batchSavingsMonthly
  );

  const alreadyOptimal =
    currentModel.id === recommendedModel.id &&
    downgradeSavingsMonthly + routingSavingsMonthly + cachingSavingsMonthly + batchSavingsMonthly < 1;

  return {
    line,
    currentModel,
    recommendedModel,
    routingPlan,
    currentMonthlyCost: roundCurrency(currentMonthlyCost),
    downgradeSavingsMonthly: roundCurrency(downgradeSavingsMonthly),
    routingSavingsMonthly: roundCurrency(routingSavingsMonthly),
    cachingSavingsMonthly: roundCurrency(cachingSavingsMonthly),
    batchSavingsMonthly: roundCurrency(batchSavingsMonthly),
    optimisedSelfServeMonthly: roundCurrency(optimisedSelfServeMonthly),
    committedSavingsMonthly: roundCurrency(committedSavingsMonthly),
    optimisedWithMeterlineMonthly: roundCurrency(optimisedWithMeterlineMonthly),
    totalSavingsMonthly: roundCurrency(totalSavingsMonthly),
    totalSavingsAnnual: roundCurrency(totalSavingsMonthly * 12),
    selfServeSavingsAnnual: roundCurrency((currentMonthlyCost - optimisedSelfServeMonthly) * 12),
    savingsPct: roundCurrency(savingsPct),
    waterfall,
    summaryReason,
    topOptions,
    alreadyOptimal,
  };
}

function buildSummaryReason(
  current: ModelSpec,
  recommended: ModelSpec,
  routingPlan: RoutingPlan,
  downgradeSavings: number,
  cachingSavings: number,
  batchSavings: number
): string {
  const parts: string[] = [];
  if (downgradeSavings > 0.01 && current.id !== recommended.id) {
    parts.push(`move from ${current.name} to ${recommended.name}`);
  }
  if (routingPlan.enabled && routingPlan.routerModelName) {
    parts.push(`route ${Math.round(routingPlan.easyShare * 100)}% of easy traffic to ${routingPlan.routerModelName}`);
  }
  if (cachingSavings > 0.01) {
    parts.push('enable prompt caching on the repeated prefix');
  }
  if (batchSavings > 0.01) {
    parts.push('shift async jobs to Batch API');
  }
  if (parts.length === 0) {
    return `${current.name} is already cost-optimal for your quality bar; only committed-use discounting saves meaningfully more.`;
  }
  const joined =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
  return `Highest-leverage move: ${joined}.`;
}

export function determineCtaTier(totalSavingsMonthly: number): CtaTier {
  if (totalSavingsMonthly >= HIGH_SAVINGS_THRESHOLD_MONTHLY) {
    return 'enterprise_meterline';
  }
  if (totalSavingsMonthly < LOW_SAVINGS_THRESHOLD_MONTHLY) {
    return 'already_efficient';
  }
  return 'standard';
}

export function optimizeWorkload(
  lines: readonly WorkloadLineInput[],
  catalog: readonly ModelSpec[] = MODEL_CATALOG
): WorkloadOptimizationReport {
  const lineResults = lines.map((line) => optimizeWorkloadLine(line, catalog));

  const totals = lineResults.reduce(
    (acc, item) => {
      acc.currentMonthlyCost += item.currentMonthlyCost;
      acc.downgradeSavingsMonthly += item.downgradeSavingsMonthly;
      acc.routingSavingsMonthly += item.routingSavingsMonthly;
      acc.cachingSavingsMonthly += item.cachingSavingsMonthly;
      acc.batchSavingsMonthly += item.batchSavingsMonthly;
      acc.optimisedSelfServeMonthly += item.optimisedSelfServeMonthly;
      acc.committedSavingsMonthly += item.committedSavingsMonthly;
      acc.optimisedWithMeterlineMonthly += item.optimisedWithMeterlineMonthly;
      acc.totalSavingsMonthly += item.totalSavingsMonthly;
      return acc;
    },
    {
      currentMonthlyCost: 0,
      downgradeSavingsMonthly: 0,
      routingSavingsMonthly: 0,
      cachingSavingsMonthly: 0,
      batchSavingsMonthly: 0,
      optimisedSelfServeMonthly: 0,
      committedSavingsMonthly: 0,
      optimisedWithMeterlineMonthly: 0,
      totalSavingsMonthly: 0,
      totalSavingsAnnual: 0,
      selfServeSavingsAnnual: 0,
      savingsPct: 0,
    }
  );

  const roundedTotals = {
    currentMonthlyCost: roundCurrency(totals.currentMonthlyCost),
    downgradeSavingsMonthly: roundCurrency(totals.downgradeSavingsMonthly),
    routingSavingsMonthly: roundCurrency(totals.routingSavingsMonthly),
    cachingSavingsMonthly: roundCurrency(totals.cachingSavingsMonthly),
    batchSavingsMonthly: roundCurrency(totals.batchSavingsMonthly),
    optimisedSelfServeMonthly: roundCurrency(totals.optimisedSelfServeMonthly),
    committedSavingsMonthly: roundCurrency(totals.committedSavingsMonthly),
    optimisedWithMeterlineMonthly: roundCurrency(totals.optimisedWithMeterlineMonthly),
    totalSavingsMonthly: roundCurrency(totals.totalSavingsMonthly),
    totalSavingsAnnual: roundCurrency(totals.totalSavingsMonthly * 12),
    selfServeSavingsAnnual: roundCurrency(
      (totals.currentMonthlyCost - totals.optimisedSelfServeMonthly) * 12
    ),
    savingsPct:
      totals.currentMonthlyCost > 0
        ? roundCurrency((totals.totalSavingsMonthly / totals.currentMonthlyCost) * 100)
        : 0,
  };

  const leverTotals: Record<LeverName, number> = {
    downgrade: roundedTotals.downgradeSavingsMonthly,
    routing: roundedTotals.routingSavingsMonthly,
    caching: roundedTotals.cachingSavingsMonthly,
    batch: roundedTotals.batchSavingsMonthly,
    committed: roundedTotals.committedSavingsMonthly,
  };

  const qualityRequirementSummary: Record<QualityRequirement, number> = {
    must_stay_frontier: 0,
    good_enough: 0,
    cheapest_that_works: 0,
  };
  const taskTypeSummary: Partial<Record<TaskType, number>> = {};

  for (const line of lines) {
    qualityRequirementSummary[line.qualityRequirement] += 1;
    taskTypeSummary[line.taskType] = (taskTypeSummary[line.taskType] ?? 0) + 1;
  }

  return {
    lines: lineResults,
    totals: roundedTotals,
    leverTotals,
    ctaTier: determineCtaTier(roundedTotals.totalSavingsMonthly),
    qualityRequirementSummary,
    taskTypeSummary,
    meterlineDiscountRate: METERLINE_COMMITTED_DISCOUNT,
    pricingCheckedDate: PRICING_CHECKED_DATE,
  };
}

export function formatUsd(amount: number, opts?: { compact?: boolean }): string {
  if (opts?.compact && Math.abs(amount) >= 1000) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: amount < 100 && amount % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
}
