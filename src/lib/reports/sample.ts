import { optimizeWorkload } from '../engine/optimizer';
import type { WorkloadLineInput } from '../models/types';
import type { StoredReport } from './types';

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

let cachedSampleReport: StoredReport | null = null;

export function getSampleStoredReport(): StoredReport {
  if (!cachedSampleReport) {
    cachedSampleReport = {
      id: SAMPLE_REPORT_ID,
      createdAt: '2026-12-18T00:00:00.000Z',
      lines: SAMPLE_LINES,
      report: optimizeWorkload(SAMPLE_LINES),
    };
  }
  return cachedSampleReport;
}
