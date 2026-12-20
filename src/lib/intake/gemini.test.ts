import { describe, expect, it } from 'vitest';
import { extractJsonPayload, parseWorkloadWithGemini } from './gemini';

describe('Gemini plain-English intake adapter', () => {
  it('strips markdown code fences before parsing JSON payloads', () => {
    const raw = '```json\n{"lines":[]}\n```';
    expect(extractJsonPayload(raw)).toEqual({ lines: [] });
  });

  it('falls back cleanly when GEMINI_API_KEY is missing', async () => {
    const prev = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const result = await parseWorkloadWithGemini('We run 50k chats a month on GPT-4-class models.');
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.code).toBe('ai_unavailable');
        expect(result.refundReservation).toBe(true);
      }
    } finally {
      if (prev !== undefined) process.env.GEMINI_API_KEY = prev;
    }
  });

  it('validates and normalizes a valid Gemini structured response', async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      lines: [
                        {
                          id: 'line-1',
                          label: 'Support bot',
                          provider: 'openai',
                          modelId: 'gpt-6.3-astra',
                          requestsPerMonth: 40_000,
                          avgInputTokens: 3_500,
                          avgOutputTokens: 350,
                          taskType: 'chat',
                          qualityRequirement: 'good_enough',
                          repeatedPrefixShare: 0.65,
                          batchEligibleShare: 0,
                          inferredFields: ['avgInputTokens', 'avgOutputTokens'],
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
          usageMetadata: { promptTokenCount: 700, candidatesTokenCount: 250 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const result = await parseWorkloadWithGemini('40k chats on GPT-4', {
      apiKey: 'test-key',
      fetchImpl: fakeFetch,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines).toHaveLength(1);
      expect(result.lines[0].modelId).toBe('gpt-6.3-astra');
      expect(result.actualCostUsd).toBeGreaterThan(0);
    }
  });

  it('rejects hallucinated model IDs returned by Gemini', async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      lines: [
                        {
                          id: 'line-1',
                          label: 'Bad model',
                          provider: 'openai',
                          modelId: 'gpt-4o-fake-99',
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
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const result = await parseWorkloadWithGemini('10k chats', {
      apiKey: 'test-key',
      fetchImpl: fakeFetch,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('invalid_output');
    }
  });

  it('handles upstream AbortError timeouts gracefully', async () => {
    const fakeFetch: typeof fetch = async () => {
      const err = new Error('The operation was aborted.');
      err.name = 'AbortError';
      throw err;
    };

    const result = await parseWorkloadWithGemini('Timeout test description', {
      apiKey: 'test-key',
      fetchImpl: fakeFetch,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('timeout');
    }
  });
});
