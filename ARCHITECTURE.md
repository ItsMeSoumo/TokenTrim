# Architecture

TokenTrim (by Meterline) separates untrusted AI-assisted intake from 100% deterministic cost math, keeps every secret server-side, and isolates storage behind an async `ReportStore` interface.

---

## System Diagram

```mermaid
flowchart LR
  User["Visitor Browser (No Login)"]
  LS[("localStorage\n(useSyncExternalStore)")]
  UI["Next.js 16 App Router\nWorkloadBuilder & ReportView"]
  IntakeAPI["POST /api/intake\n(Rate limit + $5/day cap)"]
  Gemini["Google Gemini API\n(Structured JSON)"]
  Engine["Deterministic Cost Engine\n(src/lib/engine)"]
  ReportsAPI["POST /api/reports\n(Server recompute)"]
  LeadsAPI["POST /api/leads\n(Rate limit + Honeypot)"]
  Store["ReportStore\n(Postgres / Memory fallback)"]
  Resend["Resend REST API\n(Transactional Email)"]
  Public["GET /r/[id]\n& /r/[id]/opengraph-image"]

  User --> UI
  UI <--> LS
  UI -- "Plain English" --> IntakeAPI
  IntakeAPI -- "x-goog-api-key" --> Gemini
  Gemini -- "JSON -> Zod check" --> IntakeAPI
  IntakeAPI -- "Fields + inferred badges" --> UI
  UI -- "User reviews & confirms" --> Engine
  Engine --> UI
  UI -- "Share URL" --> ReportsAPI
  ReportsAPI --> Engine
  ReportsAPI --> Store
  UI -- "Post-results email" --> LeadsAPI
  LeadsAPI --> Store
  LeadsAPI --> Resend
  Public -- "Allow-list PII stripped" --> Store
```

---

## Data Flow: Plain-English Input to Final Report

1. **Optional Plain-English Intake (`POST /api/intake`):**
   - Browser sends the user's description (`<= 1,500` chars).
   - Server enforces kill-switch (`LLM_INTAKE_ENABLED`), per-IP fixed-window rate limit (`10 / 10 min`), Zod length check, and UTC daily spend reservation (`$5/day` ceiling).
   - Gemini (`gemini-3.5-flash-lite`, `temperature: 0.1`, `12s` timeout) returns structured JSON constrained by `GEMINI_INTAKE_RESPONSE_SCHEMA` and a dynamically injected `MODEL_CATALOG`.
   - Server validates strictly with `intakeResponseSchema` (`.superRefine()` verifies `modelId` exists and matches `provider`) and reconciles spend using real `usageMetadata`.
   - On *any* failure (missing key, timeout, invalid JSON, cap hit), the UI surfaces a clear warning banner and falls back seamlessly to the manual form.
2. **Human Review Gate:**
   - Extracted lines populate the multi-line editor with amber **`Inferred`** badges on guessed fields. Cost math is intentionally paused until the user edits/confirms and clicks **Calculate savings**.
   - Form state persists in `localStorage` via `useSyncExternalStore` (zero SSR hydration mismatch, cross-tab sync, stale model sanitization).
3. **Deterministic Optimization (`src/lib/engine/`):**
   - Pure TypeScript functions apply levers in strict order to guarantee zero double-counting: **downgrade → smart routing → prompt caching → batch pricing → Meterline 20% committed capacity**.
   - Produces headline totals, lever chart data, top-3 model options, expandable waterfall proof, and honest CTA tier (`enterprise_meterline` >= `$1,000/mo`, `already_efficient` < `$50/mo`).
4. **Public Sharing & Dynamic OG Card (`/r/[id]`):**
   - `POST /api/reports` **recomputes** the report server-side (never trusting client totals), persists it via `ReportStore`, and returns `/r/[id]`.
   - `/r/[id]` projects data through `toPublicReport()` (explicit allow-list stripping `email`, `companyName`, `role`, `monthlySpendBand`) and renders a dynamic `1200x630` PNG card via `next/og`.
5. **Post-Results Lead Capture (`POST /api/leads`):**
   - Shown only *after* results. Validates email + optional metadata via Zod, drops bots via hidden honeypot field, enforces `5 req / 10 min / IP` rate limit, stores lead privately in `leads` table, and sends a transactional report email via Resend.

---

## Why This Stack

- **Next.js 16 (App Router) + TypeScript:** Co-locates static landing UI, server-only API routes (zero secret leakage to client bundles), dynamic metadata, and `next/og` PNG generation in a single deployable repository. Strict TypeScript plus Zod covers both compile-time and runtime safety.
- **Tailwind CSS + Custom SVG/CSS Charts:** Avoids heavy prebuilt dashboard templates and 300KB charting libraries, keeping mobile JS lean for Lighthouse Performance >= 85 and Accessibility >= 90.
- **Google Gemini REST API (`fetch`, zero SDK bloat):** Supports native OpenAPI `response_schema`, keeps dependencies tiny, and sends credentials in `x-goog-api-key` headers instead of URL query strings.
- **Standard Postgres (`pg`) behind `ReportStore`:** Works identically on Neon, Supabase, or self-hosted Postgres with zero vendor lock-in, and falls back to bounded in-memory storage when `DATABASE_URL` is unset (local dev/CI).
- **Resend REST API (`fetch`, zero SDK bloat):** Reliable free-tier transactional email with clean degradation if unconfigured.

---

## Keeping LLM Cost & Latency Bounded

- **Strict single use case:** Only plain-English intake touches an LLM; cost calculations and recommendations execute in `< 5 ms` pure TypeScript.
- **Input & output caps:** `1,500`-char prompt max, `1,200` output tokens max, `12s` `AbortController` timeout.
- **Reserve-then-reconcile spend cap:** `DailySpendCapTracker` reserves `$0.01` worst-case cost *before* calling Gemini (blocking concurrent bursts from racing past `$5.00/day` UTC), clamps `LLM_DAILY_SPEND_CAP_USD <= 5.00` in code, and reconciles with real `usageMetadata` after response.
- **Per-IP rate limits:** `10/10 min` on `/api/intake`, `20/10 min` on `/api/reports`, `5/10 min` on `/api/leads`.

---

## What Changes for 10,000 Reports/Day

1. **Shared Distributed Rate Limiter & Spend Ledger:** Replace in-memory `Map` buckets and `DailySpendCapTracker` with **Upstash Redis** (atomic `INCR` + `EXPIRE` and `INCRBYFLOAT`) so limits and the `$5/day` cap stay strictly consistent across serverless regions and cold starts.
2. **Async Email Queue & Retries:** Move Resend calls off the critical request path into a lightweight queue (Inngest / Trigger.dev / SQS) with exponential backoff and dead-letter monitoring.
3. **Edge-Cached Pricing & OG Images:** Store `MODEL_CATALOG` in Postgres with versioned snapshots (enabling automated price-change diff alerts for opted-in users) and cache rendered `/r/[id]/opengraph-image` PNGs on CDN (`Cache-Control: public, immutable, max-age=31536000` keyed by report ID + pricing version).
4. **Connection Pooling & Read Replicas:** Use PgBouncer / Neon serverless pooler for connection fan-out at ~300k reports/month (~30 GB/year JSONB stays comfortably small on a single primary with indexes on `created_at` and `email`).
5. **Turnstile / Bot Defense & Observability:** Add invisible Cloudflare Turnstile on `/api/intake` and `/api/leads`, plus OpenTelemetry traces and structured Sentry alerts for schema-validation failure rate spikes.
