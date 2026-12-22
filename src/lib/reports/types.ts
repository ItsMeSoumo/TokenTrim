import type { WorkloadOptimizationReport } from '../engine/types';
import type { WorkloadLineInput } from '../models/types';

export interface LeadMetadata {
  email: string;
  companyName?: string;
  role?: string;
  monthlySpendBand?: string;
  alertOptIn?: boolean;
}

/**
 * Full stored report record (may contain private lead PII).
 * NEVER return this directly from public routes or Server Component props on /r/[id].
 */
export interface StoredReport {
  id: string;
  createdAt: string;
  lines: WorkloadLineInput[];
  report: WorkloadOptimizationReport;
  lead?: LeadMetadata;
}

/**
 * Public projection rendered on /r/[id] and its Open Graph card.
 * Strictly strips email, companyName, role, and spendBand.
 */
export interface PublicReport {
  id: string;
  createdAt: string;
  lines: WorkloadLineInput[];
  report: WorkloadOptimizationReport;
}

export interface ReportStore {
  create(record: StoredReport): Promise<StoredReport>;
  getById(id: string): Promise<StoredReport | null>;
  attachLead(id: string, lead: LeadMetadata): Promise<StoredReport | null>;
}
