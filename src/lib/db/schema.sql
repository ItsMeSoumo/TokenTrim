-- TokenTrim by Meterline — Postgres Schema (Neon / Supabase / Standard Postgres)
-- Safe to run multiple times (idempotent).

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  lines_json JSONB NOT NULL,
  report_json JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS leads (
  id BIGSERIAL PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  company_name TEXT,
  role TEXT,
  monthly_spend_band TEXT,
  alert_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  savings_monthly_usd NUMERIC(12, 2) NOT NULL DEFAULT 0,
  cta_tier TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_report_id ON leads(report_id);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email);
