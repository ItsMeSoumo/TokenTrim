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
