import type { PublicReport, StoredReport } from './types';

export const REPORT_ID_PATTERN = /^[A-Za-z0-9_-]{6,32}$/;

/**
 * Strict allow-list projection that guarantees private lead PII (email, companyName,
 * role, monthlySpendBand, or any future private field) can never leak onto public URLs.
 */
export function toPublicReport(stored: StoredReport): PublicReport {
  return {
    id: stored.id,
    createdAt: stored.createdAt,
    lines: stored.lines.map((line) => ({
      id: line.id,
      label: line.label,
      provider: line.provider,
      modelId: line.modelId,
      requestsPerMonth: line.requestsPerMonth,
      avgInputTokens: line.avgInputTokens,
      avgOutputTokens: line.avgOutputTokens,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      repeatedPrefixShare: line.repeatedPrefixShare,
      batchEligibleShare: line.batchEligibleShare,
    })),
    report: stored.report,
  };
}

export function isValidReportId(id: string): boolean {
  return REPORT_ID_PATTERN.test(id);
}
