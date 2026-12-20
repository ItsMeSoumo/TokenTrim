import { intakeResponseSchema, type ValidatedIntakeResponse } from '../models/validation';
import {
  buildIntakeSystemPrompt,
  GEMINI_INTAKE_RESPONSE_SCHEMA,
  INTAKE_TIMEOUT_MS,
} from './prompt';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export type IntakeErrorCode =
  | 'ai_disabled'
  | 'ai_unavailable'
  | 'timeout'
  | 'invalid_output'
  | 'upstream_error';

export type IntakeParseResult =
  | {
      ok: true;
      lines: ValidatedIntakeResponse['lines'];
      model: string;
      actualCostUsd: number;
    }
  | {
      ok: false;
      code: IntakeErrorCode;
      message: string;
      /** True if the failure occurred before upstream billing (safe to refund reserved cap). */
      refundReservation: boolean;
    };

/**
 * Strips optional markdown code fences and parses JSON safely.
 */
export function extractJsonPayload(rawText: string): unknown {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(unfenced);
}

/**
 * Conservative upper-bound Gemini token cost estimation for spend-cap reconciliation.
 * Uses $0.50 / 1M input and $2.00 / 1M output as a safe ceiling above Flash-Lite rates.
 */
export function estimateGeminiUsageCostUsd(inputTokens: number, outputTokens: number): number {
  const safeIn = Math.max(0, inputTokens);
  const safeOut = Math.max(0, outputTokens);
  return (safeIn / 1_000_000) * 0.5 + (safeOut / 1_000_000) * 2.0;
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
  };
}

export async function parseWorkloadWithGemini(
  userDescription: string,
  options?: {
    apiKey?: string;
    model?: string;
    timeoutMs?: number;
    fetchImpl?: typeof fetch;
  }
): Promise<IntakeParseResult> {
  const apiKey = options?.apiKey ?? process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      code: 'ai_unavailable',
      message: 'AI intake is not configured right now. Please enter your workload in the manual form below.',
      refundReservation: true,
    };
  }

  const model = options?.model ?? process.env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL;
  const timeoutMs = options?.timeoutMs ?? INTAKE_TIMEOUT_MS;
  const fetchImpl = options?.fetchImpl ?? fetch;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: buildIntakeSystemPrompt() }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userDescription }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 1200,
          response_mime_type: 'application/json',
          response_schema: GEMINI_INTAKE_RESPONSE_SCHEMA,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        ok: false,
        code: 'upstream_error',
        message: 'AI extraction failed temporarily. Please review or fill in the manual form below.',
        refundReservation: response.status >= 400 && response.status < 500,
      };
    }

    const payload = (await response.json()) as GeminiGenerateContentResponse;
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    const promptTokens = payload.usageMetadata?.promptTokenCount ?? 800;
    const outputTokens = payload.usageMetadata?.candidatesTokenCount ?? 400;
    const actualCostUsd = estimateGeminiUsageCostUsd(promptTokens, outputTokens);

    if (!rawText) {
      return {
        ok: false,
        code: 'invalid_output',
        message: 'AI returned an empty response. Please use the manual form below.',
        refundReservation: false,
      };
    }

    let parsedJson: unknown;
    try {
      parsedJson = extractJsonPayload(rawText);
    } catch {
      return {
        ok: false,
        code: 'invalid_output',
        message: 'AI returned malformed JSON. Please use the manual form below.',
        refundReservation: false,
      };
    }

    const validated = intakeResponseSchema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        ok: false,
        code: 'invalid_output',
        message:
          'AI suggested values outside our verified model catalog or schema. Please use the manual form below.',
        refundReservation: false,
      };
    }

    // Clamp IDs deterministically & deduplicate if LLM repeats an id.
    const seen = new Set<string>();
    const normalizedLines = validated.data.lines.map((line, index) => {
      let id = line.id || `line-${index + 1}`;
      if (seen.has(id)) {
        id = `line-${index + 1}-${crypto.randomUUID().slice(0, 6)}`;
      }
      seen.add(id);
      return {
        ...line,
        id,
        inferredFields: Array.from(new Set(line.inferredFields)),
      };
    });

    return {
      ok: true,
      lines: normalizedLines,
      model,
      actualCostUsd,
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return {
        ok: false,
        code: 'timeout',
        message: 'AI extraction timed out. Please try again or fill in the manual form below.',
        refundReservation: false,
      };
    }
    return {
      ok: false,
      code: 'upstream_error',
      message: 'Could not reach the AI service. Please use the manual form below.',
      refundReservation: true,
    };
  } finally {
    clearTimeout(timer);
  }
}
