import { MODEL_CATALOG } from '../models/catalog';
import type { ModelSpec, ModelTier, QualityRequirement, TaskType } from '../models/types';

/**
 * Fraction of repeated prefix tokens assumed to hit the prompt cache.
 * The remaining 5% accounts for TTL expirations, deployments, and cold starts
 * (charged at the provider's cacheWriteMultiplier).
 */
export const ASSUMED_CACHE_HIT_RATE = 0.95;

/** Meterline committed-use discount applied last on remaining spend. */
export const METERLINE_COMMITTED_DISCOUNT = 0.2;

/**
 * Assumed share of "easy" requests that can safely route to a smaller model
 * when qualityRequirement is 'good_enough'.
 */
export const ROUTING_SPLITS_BY_TASK: Record<TaskType, { easyShare: number; rationale: string }> = {
  classification: {
    easyShare: 0.85,
    rationale: 'Most tagging, sentiment, and schema extraction requests are unambiguous; 15% edge cases escalate.',
  },
  summarisation: {
    easyShare: 0.7,
    rationale: 'Routine notes and digests compress cleanly on small models; dense legal/technical docs escalate.',
  },
  chat: {
    easyShare: 0.6,
    rationale: 'FAQs, greetings, and order lookups route down; multi-turn troubleshooting and escalations stay up.',
  },
  rag: {
    easyShare: 0.5,
    rationale: 'Single-chunk fact lookups route down; multi-hop synthesis across conflicting sources stays up.',
  },
  code: {
    easyShare: 0.35,
    rationale: 'Boilerplate, docstrings, and simple SQL route down; architecture and multi-file bugs escalate.',
  },
  agentic: {
    easyShare: 0.2,
    rationale: 'Only intent triage and final formatting step down; tool-calling loops stay on strong/frontier models.',
  },
};

export function allowedTiersForRequirement(req: QualityRequirement): readonly ModelTier[] {
  switch (req) {
    case 'must_stay_frontier':
      return ['frontier'];
    case 'good_enough':
      return ['frontier', 'strong'];
    case 'cheapest_that_works':
      return ['frontier', 'strong', 'efficient'];
  }
}

export function getEligibleModels(
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
  catalog: readonly ModelSpec[] = MODEL_CATALOG
): ModelSpec[] {
  const allowed = allowedTiersForRequirement(qualityRequirement);
  return catalog.filter((model) => {
    const tier = model.tiersByTask[taskType];
    return tier !== undefined && allowed.includes(tier);
  });
}

/**
 * Standard uncached, non-batch monthly cost in USD at list pricing.
 */
export function calculateBaseMonthlyCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number
): number {
  const inputTokensM = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const outputTokensM = (requestsPerMonth * avgOutputTokens) / 1_000_000;
  return inputTokensM * model.inputPricePer1M + outputTokensM * model.outputPricePer1M;
}

/**
 * Calculates monthly cost WITH prompt caching applied (no batch).
 * Enforces each provider's minimum prefix floor, cache write multiplier,
 * and null cache support (e.g., Together AI serverless).
 */
export function calculateCachedMonthlyCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixShare: number
): { cost: number; cachingActivated: boolean; reason: string } {
  const baseCost = calculateBaseMonthlyCost(model, requestsPerMonth, avgInputTokens, avgOutputTokens);

  if (repeatedPrefixShare <= 0) {
    return { cost: baseCost, cachingActivated: false, reason: 'No repeated prefix configured.' };
  }

  if (model.cacheReadPricePer1M === null) {
    return {
      cost: baseCost,
      cachingActivated: false,
      reason: `${model.providerName} does not discount cached inputs on standard serverless endpoints.`,
    };
  }

  const prefixTokens = avgInputTokens * repeatedPrefixShare;
  if (prefixTokens < model.cacheMinPrefixTokens) {
    return {
      cost: baseCost,
      cachingActivated: false,
      reason: `Repeated prefix (~${Math.round(prefixTokens)} tokens) is below ${model.providerName}'s ${model.cacheMinPrefixTokens}-token cache minimum.`,
    };
  }

  const nonPrefixTokens = avgInputTokens - prefixTokens;
  const cacheHitTokensM = (requestsPerMonth * prefixTokens * ASSUMED_CACHE_HIT_RATE) / 1_000_000;
  const cacheWriteTokensM = (requestsPerMonth * prefixTokens * (1 - ASSUMED_CACHE_HIT_RATE)) / 1_000_000;
  const uncachedInputM = (requestsPerMonth * nonPrefixTokens) / 1_000_000;
  const outputM = (requestsPerMonth * avgOutputTokens) / 1_000_000;

  const cachedCost =
    uncachedInputM * model.inputPricePer1M +
    cacheHitTokensM * model.cacheReadPricePer1M +
    cacheWriteTokensM * model.inputPricePer1M * model.cacheWriteMultiplier +
    outputM * model.outputPricePer1M;

  // Never increase cost if a write surcharge somehow outweighs cache hits.
  if (cachedCost >= baseCost) {
    return {
      cost: baseCost,
      cachingActivated: false,
      reason: 'Cache write overhead outweighed cache read savings.',
    };
  }

  return {
    cost: cachedCost,
    cachingActivated: true,
    reason: `95% cache hit rate on ~${Math.round(prefixTokens)} repeated prefix tokens (${model.cacheWriteMultiplier}x write multiplier).`,
  };
}

/**
 * Calculates final monthly cost for a single model after BOTH caching and batch.
 * Respects stackable vs non-stackable provider rules (e.g. Groq batch does not stack with cache).
 */
export function calculateModelCostWithCacheAndBatch(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixShare: number,
  batchEligibleShare: number
): {
  baseCost: number;
  afterCacheCost: number;
  afterBatchCost: number;
  cachingActivated: boolean;
  batchActivated: boolean;
  batchNote: string;
} {
  const baseCost = calculateBaseMonthlyCost(model, requestsPerMonth, avgInputTokens, avgOutputTokens);
  const cacheResult = calculateCachedMonthlyCost(
    model,
    requestsPerMonth,
    avgInputTokens,
    avgOutputTokens,
    repeatedPrefixShare
  );

  const clampedBatch = Math.min(1, Math.max(0, batchEligibleShare));
  if (clampedBatch <= 0) {
    return {
      baseCost,
      afterCacheCost: cacheResult.cost,
      afterBatchCost: cacheResult.cost,
      cachingActivated: cacheResult.cachingActivated,
      batchActivated: false,
      batchNote: 'No batch-eligible traffic configured.',
    };
  }

  if (!model.supportsBatch || model.batchDiscountRate <= 0) {
    return {
      baseCost,
      afterCacheCost: cacheResult.cost,
      afterBatchCost: cacheResult.cost,
      cachingActivated: cacheResult.cachingActivated,
      batchActivated: false,
      batchNote: `${model.providerName} does not offer a separate 50% Batch API (off-peak rates already modeled).`,
    };
  }

  const realtimeShare = 1 - clampedBatch;
  const realtimeCost = cacheResult.cost * realtimeShare;

  if (model.batchStackableWithCache) {
    const batchShareCost = cacheResult.cost * clampedBatch * (1 - model.batchDiscountRate);
    const total = realtimeCost + batchShareCost;
    return {
      baseCost,
      afterCacheCost: cacheResult.cost,
      afterBatchCost: total,
      cachingActivated: cacheResult.cachingActivated,
      batchActivated: total < cacheResult.cost,
      batchNote: `${Math.round(model.batchDiscountRate * 100)}% Batch API discount stacked on ${Math.round(clampedBatch * 100)}% async traffic.`,
    };
  }

  // Non-stackable (e.g., Groq): batch share gets whichever is cheaper — batch-only OR cache-only.
  const batchOnlyForShare = baseCost * clampedBatch * (1 - model.batchDiscountRate);
  const cacheOnlyForShare = cacheResult.cost * clampedBatch;
  const bestBatchShareCost = Math.min(batchOnlyForShare, cacheOnlyForShare);
  const total = realtimeCost + bestBatchShareCost;
  const usedBatchOverCache = batchOnlyForShare < cacheOnlyForShare;

  return {
    baseCost,
    afterCacheCost: cacheResult.cost,
    afterBatchCost: total,
    cachingActivated: cacheResult.cachingActivated,
    batchActivated: usedBatchOverCache,
    batchNote: usedBatchOverCache
      ? `${Math.round(model.batchDiscountRate * 100)}% Batch API chosen over caching on ${Math.round(clampedBatch * 100)}% async traffic (non-stackable on ${model.providerName}).`
      : `Caching kept on async traffic because it beat the non-stackable Batch API discount on ${model.providerName}.`,
  };
}
