# TokenTrim (by Meterline)

TokenTrim is a free, no-login LLM API cost optimizer built as a product-led lead-generation tool for Meterline. Developers and founders describe their workload in plain English (or enter lines manually) and get an instant, source-backed cost breakdown across seven providers showing downgrade, routing, prompt-caching, batch, and committed-capacity savings without double-counting.

**Live URL:** https://token-trim-sage.vercel.app  
**Sample shareable report:** https://token-trim-sage.vercel.app/r/sample-support-bot  
**Demo video:** https://drive.google.com/file/d/1S0Sv5_loHtdBTJQFZjysMbDhgDnGhOdR/view?usp=sharing

## Screenshots

![Plain-English workload intake and editable workflow form](./public/screenshots/intake.png)
![Deterministic cost breakdown, Meterline CTA, and lever waterfall chart](./public/screenshots/results.png)
![Dynamic 1200x630 Open Graph share preview card](./public/screenshots/share-og.png)

## Quick Start

### 1. Install & Run Locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. The app works fully in manual mode and with bounded in-memory storage even when optional API keys are unset.

### 2. Verify Lint, Type-Check & Tests

```bash
npm run lint && npm run typecheck && npm test
```

### 3. Deploy

Deploy directly to Vercel (or any Next.js 16 host), configure the environment variables below, and apply `src/lib/db/schema.sql` to your Postgres database (Neon, Supabase, or standard Postgres).

### Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Optional (for AI intake) | Server-side key for Google Gemini plain-English workload extraction (`x-goog-api-key` header). |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-3.5-flash-lite`. |
| `LLM_INTAKE_ENABLED` | Optional | Set `false` to disable AI intake and force manual-only mode. |
| `LLM_DAILY_SPEND_CAP_USD` | Optional | Hard UTC daily spend ceiling, clamped in code to max `$5.00/day`. |
| `DATABASE_URL` | Optional | Standard Postgres connection string (`pg`). Falls back to bounded in-memory storage when unset. |
| `RESEND_API_KEY` | Optional | Resend REST API key for sending transactional report links. |
| `RESEND_FROM_EMAIL` | Optional | Verified sender address for report emails. |
| `NEXT_PUBLIC_APP_URL` | Recommended | Canonical public base URL used in Open Graph tags and emailed report links. |

## Decisions (5 Key Trade-Offs)

1. **LLM strictly for intake, never for math:** Gemini (`POST /api/intake`) only converts plain English into schema-validated workload lines with amber `Inferred` badges for review. All pricing and savings arithmetic is 100% deterministic TypeScript (`src/lib/engine/optimizer.ts`) so outputs are auditable and reproducible.
2. **Sequential anti-double-count lever order:** Levers run strictly as **downgrade → routing → prompt caching → batch → Meterline 20% committed capacity**, and provider rules are respected individually (e.g., Groq Batch API is non-stackable with caching, Anthropic applies 1.25x cache write cost). This yields smaller, defensible numbers instead of inflated headline claims.
3. **Zero SDK bloat for Gemini & Resend:** Calling both REST APIs via native `fetch` keeps dependencies minimal, avoids pulling large SDK bundles into serverless functions, and sends Gemini credentials via headers rather than URL query parameters.
4. **Async `ReportStore` interface with Postgres + memory fallback:** Putting `PostgresReportStore` (`pg`) behind the same interface as `MemoryReportStore` keeps local dev and CI zero-config while supporting Neon, Supabase, or self-hosted Postgres with no vendor lock-in.
5. **Allow-list PII stripping on public reports (`/r/[id]`):** Rather than excluding private fields via object spread, `toPublicReport()` projects only safe non-PII fields into shareable pages and `next/og` PNG cards, preventing accidental leaks if new lead fields are added later.

## Required Submission Docs

- Engineering: [ARCHITECTURE.md](./ARCHITECTURE.md) · [BUILD_LOG.md](./BUILD_LOG.md) · [RETRO.md](./RETRO.md) · [TESTS.md](./TESTS.md) · [PRICING_SOURCES.md](./PRICING_SOURCES.md) · [MODEL_TIERS.md](./MODEL_TIERS.md) · [PROMPTS.md](./PROMPTS.md)
- Product & GTM: [GTM.md](./GTM.md) · [UNIT_ECONOMICS.md](./UNIT_ECONOMICS.md) · [CUSTOMER_CONVERSATIONS.md](./CUSTOMER_CONVERSATIONS.md) · [LANDING_COPY.md](./LANDING_COPY.md) · [METRICS.md](./METRICS.md)
