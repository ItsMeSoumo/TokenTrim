# Automated Tests

TokenTrim uses **Vitest** (`vitest.config.ts`) for fast, deterministic unit tests across the cost engine and LLM output schema validation.

## How to Run

```bash
npm test
```

For CI verification (matching `.github/workflows/ci.yml`):

```bash
npm run lint && npm run typecheck && npm test
```

## Test Suite Inventory (16 Tests)

### 1. Cost Engine — `src/lib/engine/optimizer.test.ts` (11 tests)
1. **Baseline monthly cost math** — Verifies exact published input/output token pricing (`gpt-6.3-astra`: 40k reqs × 3k in / 400 out = $1,600.00/mo).
2. **No double-counting proof** — Proves the sequential waterfall invariant (`current - sum(levers) === optimised`), confirms Meterline's 20% discount applies *only* to remaining self-serve spend, and asserts caching savings are calculated on the post-downgrade model rather than the original expensive model.
3. **Frontier quality constraint** — Verifies `must_stay_frontier` keeps recommendations on `frontier` tier models and disables routing (`routingSavingsMonthly === 0`).
4. **Task-specific guardrails** — Verifies `agentic` downgrades stop at the `strong` tier (never tiny 3B/8B models) and `code` excludes 3B/8B/`mistral-5-nano`.
5. **Prompt caching minimum prefix floor** — Confirms prefixes under 1,024 tokens yield $0 savings on Anthropic, while prefixes >= 1,024 tokens apply the real `1.25x` write multiplier and 95% hit rate.
6. **Non-stackable vs stackable Batch API** — Confirms Groq Batch API (50% off) does *not* stack with prompt caching (`0.5 * baseCost`), whereas Anthropic stacks both for strictly lower cost.
7. **`cheapest_that_works` routing rule** — Confirms zero extra routing savings are counted once already downgraded to the cheapest eligible model.
8. **Honest CTA thresholds** — Confirms `>$1,000/mo` maps to `enterprise_meterline`, `<$50/mo` maps to `already_efficient`, and tiny already-cheap workloads report $0 downgrade savings honestly.
9. **Multi-line aggregation** — Confirms multi-line reports sum all levers cleanly with zero double-counting and correct annual totals (`monthly * 12`).
10. **No forced upgrades** — Confirms a user already on `llama-3.1-8b-instant` is never pushed to a pricier model.
11. **Top-3 model comparison ordering** — Confirms up to 3 eligible alternatives are returned sorted ascending by optimized monthly cost.

### 2. LLM Output Schema Validation — `src/lib/models/validation.test.ts` (5 tests)
1. **Valid multi-line structured intake** — Accepts well-formed JSON with `inferredFields` markers and notes.
2. **Rejects hallucinated model IDs** — Rejects unknown models (e.g., `gpt-99-turbo-ultra`) not present in the verified catalog.
3. **Rejects provider/model mismatch** — Cross-field `.superRefine()` catches mismatched pairs (e.g., `openai` + `claude-sonnet-5.5`).
4. **Rejects out-of-range ratios and empty arrays** — Rejects `repeatedPrefixShare > 0.95`, negative `batchEligibleShare`, `0` requests, and empty `lines`.
5. **Rejects malformed non-object payloads** — Safely fails strings, `null`, and empty objects so the intake endpoint falls back to the manual form.
