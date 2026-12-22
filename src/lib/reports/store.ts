import { randomBytes } from 'node:crypto';
import { PostgresReportStore } from './postgresStore';
import { getSampleStoredReport, SAMPLE_REPORT_ID } from './sample';
import { isValidReportId } from './sanitize';
import type { LeadMetadata, ReportStore, StoredReport } from './types';

export { getSampleStoredReport, SAMPLE_REPORT_ID };

export function generateReportId(): string {
  return randomBytes(8).toString('base64url');
}

/**
 * In-memory ReportStore used in local dev and CI when DATABASE_URL is not configured.
 * Implements the exact same async ReportStore contract as PostgresReportStore.
 */
export class MemoryReportStore implements ReportStore {
  private readonly records = new Map<string, StoredReport>();
  private readonly maxRecords: number;

  constructor(options?: { maxRecords?: number; seedSample?: boolean }) {
    this.maxRecords = options?.maxRecords ?? 500;
    if (options?.seedSample !== false) {
      this.records.set(SAMPLE_REPORT_ID, getSampleStoredReport());
    }
  }

  async create(record: StoredReport): Promise<StoredReport> {
    if (this.records.size >= this.maxRecords) {
      for (const key of this.records.keys()) {
        if (key !== SAMPLE_REPORT_ID) {
          this.records.delete(key);
          break;
        }
      }
    }
    this.records.set(record.id, record);
    return record;
  }

  async getById(id: string): Promise<StoredReport | null> {
    if (!isValidReportId(id)) {
      return null;
    }
    return this.records.get(id) ?? null;
  }

  async attachLead(id: string, lead: LeadMetadata): Promise<StoredReport | null> {
    const existing = this.records.get(id);
    if (!existing) {
      return null;
    }
    const updated: StoredReport = { ...existing, lead };
    this.records.set(id, updated);
    return updated;
  }
}

const globalForReports = globalThis as unknown as {
  tokenTrimReportStore?: ReportStore;
  tokenTrimStoreDriver?: 'postgres' | 'memory';
};

export function getReportStore(): ReportStore {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const desiredDriver: 'postgres' | 'memory' = databaseUrl ? 'postgres' : 'memory';

  if (!globalForReports.tokenTrimReportStore || globalForReports.tokenTrimStoreDriver !== desiredDriver) {
    globalForReports.tokenTrimReportStore =
      desiredDriver === 'postgres' && databaseUrl
        ? new PostgresReportStore(databaseUrl)
        : new MemoryReportStore({ seedSample: true });
    globalForReports.tokenTrimStoreDriver = desiredDriver;
  }
  return globalForReports.tokenTrimReportStore;
}
