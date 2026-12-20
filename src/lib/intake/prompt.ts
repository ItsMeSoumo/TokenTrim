import { MODEL_CATALOG } from '../models/catalog';

export const MAX_INTAKE_INPUT_CHARS = 1500;
export const INTAKE_TIMEOUT_MS = 12_000;

/**
 * Generates the exact compact catalog reference embedded inside the system prompt
 * so the LLM can only pick verified modelId/provider pairs.
 */
export function buildCatalogPromptBlock(): string {
  return MODEL_CATALOG.map(
    (m) => `- ${m.provider} / ${m.id} (${m.name}, ${m.role})`
  ).join('\n');
}

export function buildIntakeSystemPrompt(): string {
  return `You are TokenTrim's structured workload extractor for Meterline.
Your ONLY job is to convert a user's plain-English description of their LLM API usage into structured JSON workload lines.
Do NOT calculate prices, costs, or savings. Do NOT invent models outside the catalog below.

Allowed provider and modelId pairs:
${buildCatalogPromptBlock()}

Allowed taskType values: "chat", "classification", "summarisation", "code", "rag", "agentic".
Allowed qualityRequirement values: "must_stay_frontier", "good_enough", "cheapest_that_works".

Mapping heuristics when the user uses informal names or omits numbers:
- "GPT-4-class" / "best OpenAI" / "flagship OpenAI" -> openai / gpt-6.3-astra (mark "modelId" in inferredFields).
- "Claude Sonnet" / "mid-tier Claude" -> anthropic / claude-sonnet-5.5 (mark "modelId" inferred).
- "Claude Opus" / "best Claude" -> anthropic / claude-opus-5.5 or claude-fable-5.2 (mark "modelId" inferred).
- "Gemini Pro" / "best Gemini" -> google / gemini-4-carbon (mark "modelId" inferred).
- "Gemini Flash" -> google / gemini-4-hydrogen (mark "modelId" inferred).
- "Llama 70B" -> groq / llama-3.3-70b-versatile. "Llama 8B" -> groq / llama-3.1-8b-instant.
- If a line omits provider/model completely (e.g. "a nightly job that tags 200k tickets"), inherit the most likely model from the prompt or default to openai / gpt-6.2-sol and mark both "provider" and "modelId" in inferredFields.
- Token defaults when omitted (ALWAYS mark inferred in inferredFields):
  - chat: avgInputTokens 1800 (3500 if "long system prompt"), avgOutputTokens 350, repeatedPrefixShare 0.35 (0.65 if "long system prompt")
  - classification: avgInputTokens 600, avgOutputTokens 60, repeatedPrefixShare 0.3
  - summarisation: avgInputTokens 2500, avgOutputTokens 400, repeatedPrefixShare 0.2
  - code: avgInputTokens 2000, avgOutputTokens 600, repeatedPrefixShare 0.25
  - rag: avgInputTokens 4000, avgOutputTokens 350, repeatedPrefixShare 0.45
  - agentic: avgInputTokens 3500, avgOutputTokens 700, repeatedPrefixShare 0.3
- batchEligibleShare: 0.9 to 1.0 for "nightly", "offline", "daily", "backfill", or "async" jobs; 0 for real-time chat/interactive flows. Mark "batchEligibleShare" inferred unless explicitly quantified.
- qualityRequirement:
  - classification/tagging -> "cheapest_that_works" (mark inferred unless stated)
  - general chat/support/summarisation/rag -> "good_enough" (mark inferred unless stated)
  - explicitly "critical", "highest accuracy", or "must be frontier" -> "must_stay_frontier"
- List EVERY field you assumed, defaulted, or mapped loosely inside "inferredFields".
- Use concise "id" values like "line-1", "line-2".
- Keep "inferenceNotes" under 200 characters explaining the key assumption(s).
- Split distinct workflows (e.g., support bot + nightly ticket tagger) into separate lines (max 10 lines).
- Return strictly valid JSON matching the provided schema.`;
}

const VALID_PROVIDERS = [
  'openai',
  'anthropic',
  'google',
  'mistral',
  'deepseek',
  'groq',
  'together',
] as const;

const VALID_TASKS = [
  'chat',
  'classification',
  'summarisation',
  'code',
  'rag',
  'agentic',
] as const;

const VALID_QUALITY = [
  'must_stay_frontier',
  'good_enough',
  'cheapest_that_works',
] as const;

const VALID_INFERRED_FIELDS = [
  'provider',
  'modelId',
  'requestsPerMonth',
  'avgInputTokens',
  'avgOutputTokens',
  'taskType',
  'qualityRequirement',
  'repeatedPrefixShare',
  'batchEligibleShare',
] as const;

/**
 * OpenAPI 3.0 response_schema passed to Gemini's generateContent API.
 */
export const GEMINI_INTAKE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    lines: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          label: { type: 'STRING' },
          provider: { type: 'STRING', enum: [...VALID_PROVIDERS] },
          modelId: { type: 'STRING' },
          requestsPerMonth: { type: 'INTEGER' },
          avgInputTokens: { type: 'INTEGER' },
          avgOutputTokens: { type: 'INTEGER' },
          taskType: { type: 'STRING', enum: [...VALID_TASKS] },
          qualityRequirement: { type: 'STRING', enum: [...VALID_QUALITY] },
          repeatedPrefixShare: { type: 'NUMBER' },
          batchEligibleShare: { type: 'NUMBER' },
          inferredFields: {
            type: 'ARRAY',
            items: { type: 'STRING', enum: [...VALID_INFERRED_FIELDS] },
          },
          inferenceNotes: { type: 'STRING' },
        },
        required: [
          'id',
          'label',
          'provider',
          'modelId',
          'requestsPerMonth',
          'avgInputTokens',
          'avgOutputTokens',
          'taskType',
          'qualityRequirement',
          'repeatedPrefixShare',
          'batchEligibleShare',
          'inferredFields',
        ],
      },
    },
  },
  required: ['lines'],
} as const;
