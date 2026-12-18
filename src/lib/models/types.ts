export type ProviderId =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'mistral'
  | 'deepseek'
  | 'groq'
  | 'together';

export type ModelTier = 'frontier' | 'strong' | 'efficient';

export type ProviderLineupRole = 'flagship' | 'mid-tier' | 'smallest';

export type TaskType =
  | 'chat'
  | 'classification'
  | 'summarisation'
  | 'code'
  | 'rag'
  | 'agentic';

export type QualityRequirement =
  | 'must_stay_frontier'
  | 'good_enough'
  | 'cheapest_that_works';

export interface ModelSpec {
  id: string;
  name: string;
  provider: ProviderId;
  providerName: string;
  role: ProviderLineupRole;
  /** Published input price in USD per 1M tokens. */
  inputPricePer1M: number;
  /** Published output price in USD per 1M tokens. */
  outputPricePer1M: number;
  /** Cached input read price in USD per 1M tokens, or null if caching is unsupported. */
  cacheReadPricePer1M: number | null;
  /** Multiplier applied when writing prefixes to the prompt cache (e.g. 1.25 for Anthropic 5m TTL, 1.0 for automatic caching). */
  cacheWriteMultiplier: number;
  /** Minimum prefix length in tokens for prompt caching to activate, if applicable. */
  cacheMinPrefixTokens: number;
  /** Whether the provider offers an asynchronous Batch API for up to 24h turnaround. */
  supportsBatch: boolean;
  /** Fractional discount for Batch API (e.g. 0.5 = 50% off standard rates). */
  batchDiscountRate: number;
  /** Whether batch discount can stack with prompt caching discounts on the same request. */
  batchStackableWithCache: boolean;
  contextWindow: number;
  /**
   * Quality tier per task type. Omitting a task type intentionally excludes the model
   * from recommendations for that task (e.g. ultra-small models excluded from complex code/agentic loops).
   */
  tiersByTask: Partial<Record<TaskType, ModelTier>>;
  benchmarkNote: string;
  pricingUrl: string;
}

export interface WorkloadLineInput {
  id: string;
  label: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Share of input tokens that belong to a repeated prefix (0 to 1). */
  repeatedPrefixShare: number;
  /** Share of requests that can tolerate up to 24h batch latency (0 to 1). */
  batchEligibleShare: number;
}

export type InferredFieldName =
  | 'provider'
  | 'modelId'
  | 'requestsPerMonth'
  | 'avgInputTokens'
  | 'avgOutputTokens'
  | 'taskType'
  | 'qualityRequirement'
  | 'repeatedPrefixShare'
  | 'batchEligibleShare';

export interface IntakeExtractedLine extends WorkloadLineInput {
  inferredFields: InferredFieldName[];
  inferenceNotes?: string;
}
