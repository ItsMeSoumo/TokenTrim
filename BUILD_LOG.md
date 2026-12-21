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

## Day 3 — 2026-12-20
**Hours worked:** 3.5
**Shipped today:**
- Built abuse protection and cost-safety guards in `src/lib/security/`: per-IP fixed-window rate limiter (`10 req / 10 min`), client IP extractor, and UTC `DailySpendCapTracker` clamped to a hard **$5.00/day** ceiling with pre-request reservation and post-response reconciliation.
- Implemented the Plain-English LLM Intake pipeline using Google Gemini REST API (`src/lib/intake/prompt.ts`, `src/lib/intake/gemini.ts`, `src/app/api/intake/route.ts`) with dynamic catalog injection, OpenAPI `response_schema`, strict Zod validation, `12s` `AbortController` timeout, `1,500`-char input limit, kill-switch (`LLM_INTAKE_ENABLED`), and seamless fallback to the manual form.
- Documented the full system prompt, schema, and design rationale in `PROMPTS.md` and added `.env.example`.
- Built the accessible, responsive Workload Input UI (`src/components/WorkloadBuilder.tsx`, `src/components/usePersistedWorkload.ts`, `src/app/page.tsx`) featuring plain-English intake, example prompt chip, multi-line editing across all 7 providers, amber `Inferred` badges that clear on user edit, explicit review gate before cost calculation, SSR-safe `localStorage` persistence via `useSyncExternalStore`, and an instant deterministic cost preview.
- Added 8 new Vitest tests (`security.test.ts`, `gemini.test.ts`), bringing the suite to 24 automated tests, and updated `TESTS.md`.
**Learned:**
- Using pre-request spend reservation (`$0.01` worst-case ceiling per call) plus post-response reconciliation prevents concurrent requests from racing past the `$5/day` safety cap.
- Sending the Gemini API key in the `x-goog-api-key` header instead of a query string prevents accidental key leakage in proxy/access logs.
**Stuck on:**
- Caught React 19's `react-hooks/set-state-in-effect` ESLint error when hydrating `localStorage` inside `useEffect`, and refactored persistence cleanly to `useSyncExternalStore` (which also syncs across browser tabs and validates stale model IDs on read).
**Tomorrow:**
- Expand the instant preview into the full Results Page (lever waterfall chart, top-3 model comparison cards, `>$1,000/mo` Meterline CTA, honest `<$50/mo` price-drop alert state) plus shareable public report URLs (`/r/[id]`) with PII stripped and dynamic Open Graph images (`next/og`).

## Day 4 — 2026-12-21
**Hours worked:** 3.5
**Shipped today:**
- Built the full screenshot-worthy Results UI (`src/components/ReportView.tsx`, `src/components/LeverChart.tsx`): headline KPI cards, accessible stacked + per-lever horizontal bar chart (zero heavy chart-library bloat), per-line breakdown with expandable sequential waterfall proof, responsive top-3 model comparison table/cards with official pricing links, and honest CTA tiers (`>$1,000/mo` Meterline call card vs `<$50/mo` lean-stack notice).
- Built the shareable public report architecture (`src/lib/reports/types.ts`, `sanitize.ts`, `store.ts`) behind an async `ReportStore` interface (ready to swap memory storage for Postgres on Day 5 without changing routes or UI) plus seeded `/r/sample-support-bot`.
- Added `POST /api/reports` with IP rate limiting (`20/10 min`), Zod workload validation, and **server-side deterministic recomputation** so clients can never tamper with savings numbers.
- Built `/r/[id]` (`src/app/r/[id]/page.tsx`, `not-found.tsx`) with PII strictly stripped via allow-list projection, dynamic `generateMetadata()` + Twitter `summary_large_image` tags, and dynamic `1200x630` PNG Open Graph card generation via `next/og` (`src/app/r/[id]/opengraph-image.tsx`).
- Added 4 Vitest tests in `src/lib/reports/reports.test.ts` (suite total: 28 tests) and updated `TESTS.md`.
**Learned:**
- With Next.js 16 `cacheComponents: true` enabled, dynamic route handlers and `generateMetadata()` must explicitly opt into request-time rendering (`await connection()` + `<Suspense>`) so `next build` doesn't fail during prerendering.
- Using an allow-list projection (`toPublicReport`) rather than object spread exclusion prevents future private lead fields from accidentally leaking onto public URLs.
**Stuck on:**
- Live runtime smoke test caught a Satori (`next/og`) crash (`Expected <div> to have explicit "display: flex"`) triggered by mixed JSX text+expression children inside `opengraph-image.tsx`. Fixed by adding explicit `display: 'flex'` and single template-string children, then verified the live PNG response.
**Tomorrow:**
- Wire up real Postgres persistence (Supabase or Neon) behind `ReportStore`, add the post-results lead capture form (email, optional company/role/spend band) with IP rate limiting, send transactional emails via Resend with the report link, and run mobile Lighthouse checks.
