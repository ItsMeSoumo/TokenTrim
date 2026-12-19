import { describe, expect, it } from 'vitest';
import { getModelById } from '../models/catalog';
import type { WorkloadLineInput } from '../models/types';
import {
  calculateBaseMonthlyCost,
  calculateCachedMonthlyCost,
  calculateModelCostWithCacheAndBatch,
} from './pricing';
import { determineCtaTier, optimizeWorkload, optimizeWorkloadLine } from './optimizer';

const baseSupportLine: WorkloadLineInput = {
  id: 'line-support',
  label: 'Support Chatbot',
  provider: 'openai',
  modelId: 'gpt-6.3-astra',
  requestsPerMonth: 40_000,
  avgInputTokens: 3_000,
  avgOutputTokens: 400,
  taskType: 'chat',
  qualityRequirement: 'good_enough',
  repeatedPrefixShare: 0.6,
  batchEligibleShare: 0,
};

describe('cost engine — deterministic calculations', () => {
  it('computes exact baseline monthly cost from published per-token rates', () => {
    const astra = getModelById('gpt-6.3-astra')!;
    // 40k * 3000 = 120M input tokens * $8 = $960
    // 40k * 400 = 16M output tokens * $40 = $640
    // Total = $1,600.00
    const cost = calculateBaseMonthlyCost(astra, 40_000, 3_000, 400);
    expect(cost).toBeCloseTo(1600, 6);
  });

  it('proves levers are never double-counted and caching runs on the post-downgrade model', () => {
    const result = optimizeWorkloadLine(baseSupportLine);

    // Sum of all sequential lever savings must equal total savings (within penny rounding).
    const sumOfLevers =
      result.downgradeSavingsMonthly +
      result.routingSavingsMonthly +
      result.cachingSavingsMonthly +
      result.batchSavingsMonthly +
      result.committedSavingsMonthly;

    expect(result.currentMonthlyCost - result.optimisedWithMeterlineMonthly).toBeCloseTo(
      sumOfLevers,
      1
    );
    expect(result.optimisedSelfServeMonthly).toBeCloseTo(
      result.currentMonthlyCost -
        result.downgradeSavingsMonthly -
        result.routingSavingsMonthly -
        result.cachingSavingsMonthly -
        result.batchSavingsMonthly,
      1
    );

    // Meterline 20% discount must apply to remaining self-serve spend, NOT original spend.
    expect(result.committedSavingsMonthly).toBeCloseTo(
      result.optimisedSelfServeMonthly * 0.2,
      2
    );

    // Crucial anti-double-count check: caching savings calculated on the original
    // expensive Astra model alone would far exceed the entire post-downgrade bill!
    const astra = getModelById('gpt-6.3-astra')!;
    const cachingOnOriginalOnly =
      calculateBaseMonthlyCost(astra, 40_000, 3_000, 400) -
      calculateCachedMonthlyCost(astra, 40_000, 3_000, 400, 0.6).cost;
    expect(result.cachingSavingsMonthly).toBeLessThan(cachingOnOriginalOnly * 0.25);
  });

  it('keeps must_stay_frontier workloads strictly on frontier models with zero routing', () => {
    const frontierLine: WorkloadLineInput = {
      ...baseSupportLine,
      id: 'line-frontier',
      provider: 'anthropic',
      modelId: 'claude-fable-5.2',
      qualityRequirement: 'must_stay_frontier',
    };

    const result = optimizeWorkloadLine(frontierLine);
    expect(result.recommendedModel.tiersByTask.chat).toBe('frontier');
    expect(result.routingPlan.enabled).toBe(false);
    expect(result.routingSavingsMonthly).toBe(0);
    // Gemini 4 Neon ($3/$15) is the cheapest frontier chat model vs Fable ($8/$40)
    expect(result.recommendedModel.id).toBe('gemini-4-neon');
  });

  it('caps agentic downgrades at the strong tier and excludes 3B/8B models from code generation', () => {
    const agenticLine: WorkloadLineInput = {
      ...baseSupportLine,
      id: 'line-agentic',
      taskType: 'agentic',
      qualityRequirement: 'cheapest_that_works',
      repeatedPrefixShare: 0,
    };
    const agenticResult = optimizeWorkloadLine(agenticLine);
    expect(agenticResult.recommendedModel.tiersByTask.agentic).toBe('strong');
    expect(agenticResult.recommendedModel.id).not.toBe('llama-3.1-8b-instant');
    expect(agenticResult.recommendedModel.id).not.toBe('llama-3.2-3b-instruct-together');

    const codeLine: WorkloadLineInput = {
      ...baseSupportLine,
      id: 'line-code',
      taskType: 'code',
      qualityRequirement: 'cheapest_that_works',
      repeatedPrefixShare: 0,
    };
    const codeResult = optimizeWorkloadLine(codeLine);
    expect(
      codeResult.topOptions.every(
        (opt) =>
          opt.modelId !== 'llama-3.2-3b-instruct-together' &&
          opt.modelId !== 'llama-3.1-8b-instant' &&
          opt.modelId !== 'mistral-5-nano'
      )
    ).toBe(true);
  });

  it('enforces provider minimum prefix token floors for prompt caching', () => {
    const sonnet = getModelById('claude-sonnet-5.5')!;
    // Prefix = 500 * 0.5 = 250 tokens (< 1024 minimum) -> zero cache savings
    const belowFloor = calculateCachedMonthlyCost(sonnet, 10_000, 500, 200, 0.5);
    expect(belowFloor.cachingActivated).toBe(false);
    expect(belowFloor.cost).toBeCloseTo(calculateBaseMonthlyCost(sonnet, 10_000, 500, 200), 6);

    // Prefix = 4000 * 0.5 = 2000 tokens (>= 1024 minimum) -> activates with 1.25x write multiplier
    const aboveFloor = calculateCachedMonthlyCost(sonnet, 10_000, 4_000, 200, 0.5);
    expect(aboveFloor.cachingActivated).toBe(true);
    expect(aboveFloor.cost).toBeLessThan(calculateBaseMonthlyCost(sonnet, 10_000, 4_000, 200));
  });

  it('handles non-stackable Batch API vs prompt caching on Groq accurately', () => {
    const groq70b = getModelById('llama-3.3-70b-versatile')!;
    const anthropicSonnet = getModelById('claude-sonnet-5.5')!;

    // On Groq, 100% batch (50% off base) beats 50% cache on input-only,
    // so final cost MUST equal 0.5 * baseCost (NOT stacked!).
    const groqMix = calculateModelCostWithCacheAndBatch(groq70b, 100_000, 4_000, 500, 0.8, 1.0);
    expect(groqMix.afterBatchCost).toBeCloseTo(groqMix.baseCost * 0.5, 4);

    // On Anthropic (stackable), 100% batch + caching yields STRICTLY less than 0.5 * baseCost.
    const anthropicMix = calculateModelCostWithCacheAndBatch(
      anthropicSonnet,
      100_000,
      4_000,
      500,
      0.8,
      1.0
    );
    expect(anthropicMix.afterBatchCost).toBeLessThan(anthropicMix.baseCost * 0.5);
  });

  it('returns zero routing savings for cheapest_that_works since it is already downgraded', () => {
    const cheapLine: WorkloadLineInput = {
      ...baseSupportLine,
      id: 'line-cheap',
      taskType: 'classification',
      qualityRequirement: 'cheapest_that_works',
      batchEligibleShare: 1.0,
    };

    const result = optimizeWorkloadLine(cheapLine);
    expect(result.routingPlan.enabled).toBe(false);
    expect(result.routingSavingsMonthly).toBe(0);
    expect(result.topOptions.length).toBeLessThanOrEqual(3);
  });

  it('classifies high-savings (>$1k/mo) and low-savings (<$50/mo) CTA tiers honestly', () => {
    expect(determineCtaTier(1500)).toBe('enterprise_meterline');
    expect(determineCtaTier(250)).toBe('standard');
    expect(determineCtaTier(12.5)).toBe('already_efficient');

    // Tiny workload already on the cheapest model should be flagged honestly as already_efficient.
    const tinyReport = optimizeWorkload([
      {
        id: 'line-tiny',
        label: 'Small hobby tagger',
        provider: 'groq',
        modelId: 'llama-3.1-8b-instant',
        requestsPerMonth: 5_000,
        avgInputTokens: 400,
        avgOutputTokens: 50,
        taskType: 'classification',
        qualityRequirement: 'cheapest_that_works',
        repeatedPrefixShare: 0,
        batchEligibleShare: 0,
      },
    ]);
    expect(tinyReport.ctaTier).toBe('already_efficient');
    expect(tinyReport.totals.downgradeSavingsMonthly).toBe(0);
    expect(tinyReport.totals.totalSavingsMonthly).toBeLessThan(50);
  });

  it('aggregates multi-line workloads and preserves total cost accounting', () => {
    const ticketLine: WorkloadLineInput = {
      id: 'line-tickets',
      label: 'Nightly Ticket Tagging',
      provider: 'openai',
      modelId: 'gpt-6.2-sol',
      requestsPerMonth: 200_000,
      avgInputTokens: 800,
      avgOutputTokens: 100,
      taskType: 'classification',
      qualityRequirement: 'cheapest_that_works',
      repeatedPrefixShare: 0.4,
      batchEligibleShare: 1.0,
    };

    const report = optimizeWorkload([baseSupportLine, ticketLine]);
    expect(report.lines).toHaveLength(2);
    expect(report.ctaTier).toBe('enterprise_meterline');
    expect(report.totals.totalSavingsAnnual).toBeCloseTo(report.totals.totalSavingsMonthly * 12, 1);

    const sumOfLevers =
      report.leverTotals.downgrade +
      report.leverTotals.routing +
      report.leverTotals.caching +
      report.leverTotals.batch +
      report.leverTotals.committed;
    expect(report.totals.currentMonthlyCost - report.totals.optimisedWithMeterlineMonthly).toBeCloseTo(
      sumOfLevers,
      1
    );
  });

  it('never recommends a model upgrade that increases list price', () => {
    const cheapUserLine: WorkloadLineInput = {
      id: 'line-already-cheap',
      label: 'Cheap support bot',
      provider: 'groq',
      modelId: 'llama-3.1-8b-instant',
      requestsPerMonth: 20_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      taskType: 'chat',
      // User already runs an efficient model even though they asked for 'good_enough'
      qualityRequirement: 'good_enough',
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    };

    const result = optimizeWorkloadLine(cheapUserLine);
    expect(result.recommendedModel.id).toBe('llama-3.1-8b-instant');
    expect(result.downgradeSavingsMonthly).toBe(0);
  });

  it('returns top 3 eligible alternatives sorted by optimized monthly cost', () => {
    const result = optimizeWorkloadLine(baseSupportLine);
    expect(result.topOptions).toHaveLength(3);
    expect(result.topOptions[0].optimizedMonthlyCost).toBeLessThanOrEqual(
      result.topOptions[1].optimizedMonthlyCost
    );
    expect(result.topOptions[1].optimizedMonthlyCost).toBeLessThanOrEqual(
      result.topOptions[2].optimizedMonthlyCost
    );
  });
});
