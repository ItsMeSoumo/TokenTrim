import { Pool } from 'pg';
import { getSampleStoredReport } from './sample';
import { isValidReportId } from './sanitize';
import type { LeadMetadata, ReportStore, StoredReport } from './types';

function shouldUseSsl(connectionString: string): boolean {
  const lowered = connectionString.toLowerCase();
  if (lowered.includes('localhost') || lowered.includes('127.0.0.1')) {
    return false;
  }
  return true;
}

const globalForPg = globalThis as unknown as {
  tokenTrimPgPool?: Pool;
  tokenTrimSchemaReady?: Promise<void>;
};

function getPgPool(connectionString: string): Pool {
  if (!globalForPg.tokenTrimPgPool) {
    globalForPg.tokenTrimPgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000,
      ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : undefined,
    });
  }
  return globalForPg.tokenTrimPgPool;
}

async function ensureSchema(pool: Pool): Promise<void> {
  if (!globalForPg.tokenTrimSchemaReady) {
    globalForPg.tokenTrimSchemaReady = (async () => {
      await pool.query(`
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
      `);
    })().catch((err) => {
      globalForPg.tokenTrimSchemaReady = undefined;
      throw err;
    });
  }
  return globalForPg.tokenTrimSchemaReady;
}

/**
 * Postgres-backed ReportStore compatible with Neon, Supabase, and self-hosted Postgres.
 * Activated automatically whenever DATABASE_URL is configured.
 */
export class PostgresReportStore implements ReportStore {
  private readonly pool: Pool;

  constructor(connectionString: string) {
    this.pool = getPgPool(connectionString);
  }

  async create(record: StoredReport): Promise<StoredReport> {
    await ensureSchema(this.pool);
    await this.pool.query(
      `INSERT INTO reports (id, created_at, lines_json, report_json)
       VALUES ($1, $2, $3::jsonb, $4::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [record.id, record.createdAt, JSON.stringify(record.lines), JSON.stringify(record.report)]
    );
    return record;
  }

  async getById(id: string): Promise<StoredReport | null> {
    if (!isValidReportId(id)) {
      return null;
    }
    const sample = getSampleStoredReport();
    if (id === sample.id) {
      return sample;
    }
    await ensureSchema(this.pool);
    const result = await this.pool.query<{
      id: string;
      created_at: Date | string;
      lines_json: StoredReport['lines'];
      report_json: StoredReport['report'];
    }>(
      `SELECT id, created_at, lines_json, report_json FROM reports WHERE id = $1 LIMIT 1`,
      [id]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      createdAt:
        row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      lines: row.lines_json,
      report: row.report_json,
    };
  }

  async attachLead(id: string, lead: LeadMetadata): Promise<StoredReport | null> {
    const existing = await this.getById(id);
    if (!existing) {
      return null;
    }
    await ensureSchema(this.pool);

    // Ensure seeded sample report row exists in DB before linking foreign key lead.
    await this.create(existing);

    await this.pool.query(
      `INSERT INTO leads (
         report_id, email, company_name, role, monthly_spend_band,
         alert_opt_in, savings_monthly_usd, cta_tier
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        existing.id,
        lead.email,
        lead.companyName ?? null,
        lead.role ?? null,
        lead.monthlySpendBand ?? null,
        Boolean(lead.alertOptIn),
        existing.report.totals.totalSavingsMonthly,
        existing.report.ctaTier,
      ]
    );

    return { ...existing, lead };
  }
}
