import type { InferredFieldName, WorkloadLineInput } from '@/lib/models/types';

export const WORKLOAD_STORAGE_KEY = 'tokentrim_workload_v1';

export interface EditableWorkloadLine extends WorkloadLineInput {
  inferredFields: InferredFieldName[];
  inferenceNotes?: string;
}

export const SAMPLE_DESCRIPTION =
  'We run a support bot on GPT-4-class models, about 40k chats a month with a long system prompt, and a nightly job that tags 200k tickets.';

export const DEFAULT_WORKLOAD_LINES: EditableWorkloadLine[] = [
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
    inferredFields: [],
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
    inferredFields: [],
  },
];

export function createEmptyWorkloadLine(index: number): EditableWorkloadLine {
  return {
    id: `line-${Date.now()}-${index}`,
    label: `Workflow ${index}`,
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    requestsPerMonth: 25_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 300,
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    repeatedPrefixShare: 0.3,
    batchEligibleShare: 0,
    inferredFields: [],
  };
}

export interface PersistedWorkloadState {
  description: string;
  lines: EditableWorkloadLine[];
  needsReview: boolean;
}
