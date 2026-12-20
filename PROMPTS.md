# Prompts & Output Schema

TokenTrim uses an LLM in **exactly one place**: converting a visitor's plain-English workload description into structured workload lines (`POST /api/intake`). All cost math, model recommendations, and lever attribution are 100% deterministic TypeScript code (`src/lib/engine/`).

---

## Model & Runtime Configuration
- **Provider:** Google Gemini Developer API (REST `generateContent` via server-side Route Handler; API key sent in `x-goog-api-key` header, never exposed to client bundles or URLs).
- **Default model:** `gemini-3.5-flash-lite` (overridable via `GEMINI_MODEL`).
- **Temperature:** `0.1` (favors consistent structured extraction over creativity).
- **Timeout:** `12,000 ms` via `AbortController`.
- **Max output tokens:** `1,200`.
- **Max input characters:** `1,500`.

---

## Full System Prompt (`src/lib/intake/prompt.ts`)

```text
You are TokenTrim's structured workload extractor for Meterline.
Your ONLY job is to convert a user's plain-English description of their LLM API usage into structured JSON workload lines.
Do NOT calculate prices, costs, or savings. Do NOT invent models outside the catalog below.

Allowed provider and modelId pairs:
<dynamically injected from MODEL_CATALOG in src/lib/models/catalog.ts>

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
- Return strictly valid JSON matching the provided schema.
```

---

## Output Schema (Structured JSON + Zod Runtime Check)

Gemini enforces `response_mime_type: "application/json"` with `GEMINI_INTAKE_RESPONSE_SCHEMA` (OpenAPI 3.0). On top of that, server code validates every reply with `intakeResponseSchema` (`src/lib/models/validation.ts`):

- `lines`: array (1–10 items)
  - `id`: string (1–64 chars, deduplicated in code)
  - `label`: string (1–120 chars)
  - `provider`: enum (`openai | anthropic | google | mistral | deepseek | groq | together`)
  - `modelId`: string (verified via `.superRefine()` against `MODEL_CATALOG` **and** cross-checked to match `provider`)
  - `requestsPerMonth`: integer (`1` to `500,000,000`)
  - `avgInputTokens`: integer (`1` to `2,000,000`)
  - `avgOutputTokens`: integer (`1` to `500,000`)
  - `taskType`: enum (`chat | classification | summarisation | code | rag | agentic`)
  - `qualityRequirement`: enum (`must_stay_frontier | good_enough | cheapest_that_works`)
  - `repeatedPrefixShare`: number (`0` to `0.95`)
  - `batchEligibleShare`: number (`0` to `1`)
  - `inferredFields`: array of field names that were guessed/defaulted
  - `inferenceNotes`: optional string (`<= 240` chars)

---

## Why It's Designed This Way (and What Didn't Work)

1. **Dynamic Catalog Injection Prevents Drift:** Hardcoding model lists inside a static prompt caused mismatches whenever the pricing catalog changed. Generating the list directly from `MODEL_CATALOG` guarantees the prompt and Zod validator always agree.
2. **Explicit `inferredFields` Builds Trust:** Early prompt drafts returned numbers silently; users couldn't tell if `3,500 input tokens` came from their input or a guess. Requiring `inferredFields` + `inferenceNotes` lets the UI flag every assumption with an amber badge for review *before* any cost is calculated.
3. **Never Ask the LLM for Math:** Even informal prompts tempt LLMs to add `"estimatedCost"` fields. Explicitly forbidding price math keeps the LLM strictly on extraction while `src/lib/engine/optimizer.ts` owns all arithmetic.
4. **Abuse & Failure Handling:**
   - **Per-IP Rate Limit:** 10 requests / 10 minutes (`429` + `Retry-After`).
   - **Max Input Length:** 1,500 characters (`400`).
   - **Hard Daily Spend Cap:** `$5.00/day` UTC using pre-request reservation (`$0.01` worst-case ceiling, reconciled with real `usageMetadata` after response). Even if `LLM_DAILY_SPEND_CAP_USD` is misconfigured higher in env vars, code clamps it to `<= $5.00`. When hit, endpoint returns `429 daily_cap_reached` and the UI switches seamlessly to the manual form.
   - **Fail-safe Fallback:** Missing API key, `LLM_INTAKE_ENABLED=false`, network errors, 12s timeout, malformed JSON, or schema rejection all fall back to the manual form with a clear user message.
