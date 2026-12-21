import { randomBytes } from 'node:crypto';
import { optimizeWorkload } from '../engine/optimizer';
import type { WorkloadLineInput } from '../models/types';
import { isValidReportId } from './sanitize';
import type { LeadMetadata, ReportStore, StoredReport } from './types';

export const SAMPLE_REPORT_ID = 'sample-support-bot';

const SAMPLE_LINES: WorkloadLineInput[] = [
  {
    id: 'line-support',
    label: 'Customer Support Bot',
    provider: 'openai',
    modelId: 'gpt-6.3-astra',
    requestsPerMonth: 40_000,
    avgInputTokens: 3_500,
    avgOutputTokens: 350,
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    repeatedPrefixShare: 0.65,
    batchEligibleShare: 0,
  },
  {
    id: 'line-tickets',
    label: 'Nightly Ticket Tagging',
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    requestsPerMonth: 200_000,
    avgInputTokens: 600,
    avgOutputTokens: 60,
    taskType: 'classification',
    qualityRequirement: 'cheapest_that_works',
    repeatedPrefixShare: 0.3,
    batchEligibleShare: 1.0,
  },
];

export function generateReportId(): string {
  return randomBytes(8).toString('base64url');
}

/**
 * In-memory ReportStore used in local dev and before Postgres (Supabase/Neon) is attached on Day 5.
 * Implements the exact same async ReportStore contract so Day 5 swaps the storage layer in one file.
 */
export class MemoryReportStore implements ReportStore {
  private readonly records = new Map<string, StoredReport>();
  private readonly maxRecords: number;

  constructor(options?: { maxRecords?: number; seedSample?: boolean }) {
    this.maxRecords = options?.maxRecords ?? 500;
    if (options?.seedSample !== false) {
      this.records.set(SAMPLE_REPORT_ID, {
        id: SAMPLE_REPORT_ID,
        createdAt: '2026-12-18T00:00:00.000Z',
        lines: SAMPLE_LINES,
        report: optimizeWorkload(SAMPLE_LINES),
      });
    }
  }

  async create(record: StoredReport): Promise<StoredReport> {
    if (this.records.size >= this.maxRecords) {
      // Evict oldest non-sample entry.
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
};

export function getReportStore(): ReportStore {
  if (!globalForReports.tokenTrimReportStore) {
    globalForReports.tokenTrimReportStore = new MemoryReportStore({ seedSample: true });
  }
  return globalForReports.tokenTrimReportStore;
}
