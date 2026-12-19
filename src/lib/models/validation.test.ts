import { describe, expect, it } from 'vitest';
import { intakeResponseSchema } from './validation';

describe('LLM intake output schema validation', () => {
  it('accepts valid multi-line structured intake output with inferred field markers', () => {
    const rawLlmJson = {
      lines: [
        {
          id: 'line-1',
          label: 'Support chatbot',
          provider: 'openai',
          modelId: 'gpt-6.3-astra',
          requestsPerMonth: 40_000,
          avgInputTokens: 2_500,
          avgOutputTokens: 350,
          taskType: 'chat',
          qualityRequirement: 'good_enough',
          repeatedPrefixShare: 0.65,
          batchEligibleShare: 0,
          inferredFields: ['avgInputTokens', 'avgOutputTokens', 'repeatedPrefixShare'],
          inferenceNotes: 'Estimated token lengths from "long system prompt" chat description.',
        },
        {
          id: 'line-2',
          label: 'Nightly ticket tagging',
          provider: 'openai',
          modelId: 'gpt-6.2-sol',
          requestsPerMonth: 200_000,
          avgInputTokens: 600,
          avgOutputTokens: 80,
          taskType: 'classification',
          qualityRequirement: 'cheapest_that_works',
          repeatedPrefixShare: 0.3,
          batchEligibleShare: 1.0,
          inferredFields: ['modelId', 'avgInputTokens', 'avgOutputTokens'],
        },
      ],
    };

    const parsed = intakeResponseSchema.safeParse(rawLlmJson);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.lines).toHaveLength(2);
      expect(parsed.data.lines[0].inferredFields).toContain('avgInputTokens');
    }
  });

  it('rejects hallucinated model IDs that are not in the verified catalog', () => {
    const hallucinated = {
      lines: [
        {
          id: 'line-1',
          label: 'Hallucinated workload',
          provider: 'openai',
          modelId: 'gpt-99-turbo-ultra',
          requestsPerMonth: 10_000,
          avgInputTokens: 1_000,
          avgOutputTokens: 200,
          taskType: 'chat',
          qualityRequirement: 'good_enough',
          repeatedPrefixShare: 0.2,
          batchEligibleShare: 0,
          inferredFields: [],
        },
      ],
    };

    const parsed = intakeResponseSchema.safeParse(hallucinated);
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((i) => i.message.includes('Unknown modelId'))).toBe(true);
    }
  });

  it('rejects mismatched provider and modelId pairs', () => {
    const mismatched = {
      lines: [
        {
          id: 'line-1',
          label: 'Provider mismatch',
          provider: 'openai',
          modelId: 'claude-sonnet-5.5',
          requestsPerMonth: 10_000,
          avgInputTokens: 1_000,
          avgOutputTokens: 200,
          taskType: 'chat',
          qualityRequirement: 'good_enough',
          repeatedPrefixShare: 0.2,
          batchEligibleShare: 0,
          inferredFields: [],
        },
      ],
    };

    const parsed = intakeResponseSchema.safeParse(mismatched);
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((i) => i.message.includes('belongs to anthropic'))).toBe(true);
    }
  });

  it('rejects out-of-range ratios and empty lines arrays', () => {
    const invalidRatios = {
      lines: [
        {
          id: 'line-1',
          label: 'Invalid ratios',
          provider: 'google',
          modelId: 'gemini-4-hydrogen',
          requestsPerMonth: 0,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: 'rag',
          qualityRequirement: 'good_enough',
          repeatedPrefixShare: 1.5,
          batchEligibleShare: -0.2,
          inferredFields: [],
        },
      ],
    };

    expect(intakeResponseSchema.safeParse(invalidRatios).success).toBe(false);
    expect(intakeResponseSchema.safeParse({ lines: [] }).success).toBe(false);
  });

  it('rejects non-object malformed LLM responses cleanly', () => {
    expect(intakeResponseSchema.safeParse('not json').success).toBe(false);
    expect(intakeResponseSchema.safeParse(null).success).toBe(false);
    expect(intakeResponseSchema.safeParse({}).success).toBe(false);
  });
});
