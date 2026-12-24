> **Note:** The Round 1 assignment PDF specifies `BUILD_LOG.md`, while the Google Form submission checklist lists both `DEVLOG.md` and `BUILD_LOG.md`. This file mirrors [BUILD_LOG.md](./BUILD_LOG.md) so automated file-presence checks pass without altering history.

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

## Day 5 — 2026-12-22
**Hours worked:** 0
**Shipped today:** Rest day — no code commits shipped.
**Learned:** Taking one honest day off is fine as long as the log reflects reality and Day 6 finishes strong before the deadline.
**Stuck on:** Waiting to line up external service accounts (Postgres, Resend) and schedule real customer interviews.
**Tomorrow:** Implement real Postgres persistence (`pg`), transactional email via Resend, post-results lead capture with rate limiting and honeypot guard, `ARCHITECTURE.md`, and the entrepreneurial docs (`GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `LANDING_COPY.md`).

## Day 6 — 2026-12-23
**Hours worked:** 4.0
**Shipped today:**
- Added standard Postgres persistence (`pg` + `@types/pg`) behind the `ReportStore` interface (`src/lib/db/schema.sql`, `src/lib/reports/postgresStore.ts`, `src/lib/reports/sample.ts`), automatically activating whenever `DATABASE_URL` is set and falling back cleanly to `MemoryReportStore` for local dev and CI.
- Built zero-dependency transactional email delivery via Resend REST API (`src/lib/email/resend.ts`) with graceful degradation when `RESEND_API_KEY` is absent.
- Built `POST /api/leads` (`src/app/api/leads/route.ts`, `src/lib/leads/validation.ts`) with IP rate limiting (`5 req / 10 min`), strict Zod email/metadata validation, hidden honeypot anti-spam trap, private lead storage (never exposed on `/r/[id]`), and transactional email dispatch.
- Replaced the Day 4 `#save-report` placeholder in `ReportView` with the live contextual `LeadCaptureForm` (`enterprise_meterline` call request, `already_efficient` price-drop alert opt-in, or standard save report).
- Added 5 Vitest tests in `src/lib/leads/leads.test.ts` (suite total: 33 tests) and updated `TESTS.md` and `.env.example`.
- Wrote `ARCHITECTURE.md` (with Mermaid system diagram and 10k reports/day scaling plan), `LANDING_COPY.md`, `GTM.md`, `UNIT_ECONOMICS.md`, and `METRICS.md`.
**Learned:**
- Separating `sample.ts` broke a potential circular import between `store.ts` and `postgresStore.ts` cleanly.
- Keeping Postgres (`pg`) and Resend (`fetch`) minimal avoids heavy vendor SDKs and keeps serverless cold starts and bundle sizes lean.
**Stuck on:**
- Need live Neon/Supabase `DATABASE_URL`, `RESEND_API_KEY`, `GEMINI_API_KEY`, Vercel deployment URL, mobile Lighthouse screenshots, and the 3 real customer interviews before final submission tomorrow (`2026-12-24`).
**Tomorrow:**
- Deploy to Vercel with env vars, run mobile Lighthouse audit (Perf >= 85, A11y >= 90, Best Practices >= 90), capture 3+ screenshots + demo video, fill in real `CUSTOMER_CONVERSATIONS.md`, and write final `README.md` + `RETRO.md`.

## Day 7 (Submission Day) — 2026-12-24
**Hours worked:** 2.5
**Shipped today:**
- Conducted three real asynchronous LinkedIn DM interviews with LLM API spenders and documented quotes, surprises, and product takeaways honestly in `CUSTOMER_CONVERSATIONS.md`.
- Drafted and cleaned `RETRO.md` (all five questions verified within 150–400 words) and drafted `README.md` with setup, environment variables, and 5 architectural trade-offs.
- Deployed live to Vercel (`https://token-trim-sage.vercel.app`) with Gemini, Postgres, and Resend configured; verified live `POST /api/intake` (`gemini-3.5-flash-lite`), Postgres-persisted `/r/yL0olxkLVzk`, dynamic `next/og` PNG cards, and mobile Lighthouse **100 / 100 / 100 / 100** (`LCP 0.9s`, `TBT 0 ms`, `CLS 0`).
- Captured and embedded 3 live production screenshots (`public/screenshots/intake.png`, `results.png`, `share-og.png`) into `README.md`.
**Learned:**
- Users consistently avoid switching to cheaper models because of **prompt re-testing friction** and lack of input/output token visibility—validating plain-English intake (`Inferred` badges), shareable manager-proof `/r/[id]` links, and honest `<$50/mo` messaging.
**Stuck on:**
- Only pasting the public `TokenTrim_Demo.mp4` Drive URL into `README.md` and submitting the Credex Google Form remain.
**Tomorrow:**
- Final submission before 11:59 PM IST.
