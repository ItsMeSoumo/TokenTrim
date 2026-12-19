# Build Log

## Day 1 — 2026-12-18
**Hours worked:** 3.5
**Shipped today:**
- Named the product **TokenTrim** (by Meterline) to make the free lead-gen value obvious to cold visitors on X/HN/Product Hunt.
- Scaffolded the Next.js 16 + TypeScript + Tailwind CSS repository and installed `zod`, `lucide-react`, and `vitest`.
- Verified live official pricing pages across 7 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq, Together AI) and documented every token, prompt-cache, and batch rate in `PRICING_SOURCES.md`.
- Mapped quality tiers per task type in `MODEL_TIERS.md` backed by LMArena, Artificial Analysis, SWE-bench Verified, and provider docs, including explicit guardrails (excluding 3B/8B models from `code` and capping `agentic` downgrades at `strong`).
- Created typed domain models (`src/lib/models/types.ts`), the verified catalog (`src/lib/models/catalog.ts`), and strict Zod schemas (`src/lib/models/validation.ts`).
**Learned:**
- Real-world pricing rules vary significantly by provider: Anthropic charges a 1.25x cache write multiplier (5m TTL), DeepSeek applies automatic disk caching without write surcharges and uses off-peak/peak windows instead of a batch endpoint, and Groq's Batch API does not stack with prompt caching. Modeling these accurately prevents misleading savings estimates.
**Stuck on:**
- None on setup; noted that DeepSeek consolidated legacy aliases into `deepseek-flash` and `deepseek-v4-pro`, so I documented that honestly instead of inventing a third tier.
**Tomorrow:**
- Build the deterministic cost engine (`src/lib/engine/`) with explicit lever ordering to prevent double-counting, write 8+ Vitest tests covering cost math and LLM output validation, and set up `.github/workflows/ci.yml` + `TESTS.md`.

## Day 2 — 2026-12-19
**Hours worked:** 3.0
**Shipped today:**
- Built the deterministic cost engine in `src/lib/engine/` (`types.ts`, `pricing.ts`, `optimizer.ts`) with strict sequential lever ordering: **downgrade → routing → caching → batch → Meterline 20% committed capacity**.
- Added provider-accurate caching and batch math: minimum prefix floors (e.g., 1,024 tokens), 95% assumed cache hit rate with real `cacheWriteMultiplier` (1.25x for Anthropic/Gemini), null serverless cache handling (Together AI), and non-stackable Batch vs caching comparison (Groq).
- Wrote 16 automated Vitest unit tests across `src/lib/engine/optimizer.test.ts` (11 tests, including explicit proof against double-counting) and `src/lib/models/validation.test.ts` (5 tests validating LLM intake JSON against hallucinated model IDs and provider mismatches).
- Documented all tests in `TESTS.md` and added `.github/workflows/ci.yml` to run lint, type-check, and tests on every push to `main`.
**Learned:**
- Separating base list cost comparison (used for downgrade & routing decisions) from post-caching/batch optimization makes it much easier to explain recommendations to engineers and prevents misleading lever attribution.
- Groq's non-stackable Batch API is a classic edge case: blindly multiplying cache discount × 0.5 would overstate savings. Comparing `batchOnly` vs `cacheOnly` per async share handles it accurately.
**Stuck on:**
- Double-checked whether `must_stay_frontier` should show routing savings at all; decided to keep routing strictly off (`0%`) when users ask for frontier-only quality so we never violate their constraint.
**Tomorrow:**
- Build the multi-line Workload Input UI with `localStorage` persistence and the Plain-English LLM intake API route (structured JSON + Zod validation + timeout fallback + IP rate limit + $5/day spend cap) + `PROMPTS.md`.
