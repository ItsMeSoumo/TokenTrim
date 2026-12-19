import type { ModelSpec, ModelTier, QualityRequirement, TaskType, WorkloadLineInput } from '../models/types';

export type LeverName =
  | 'downgrade'
  | 'routing'
  | 'caching'
  | 'batch'
  | 'committed';

export interface LeverStep {
  lever: LeverName;
  label: string;
  savingsMonthly: number;
  remainingMonthly: number;
  explanation: string;
}

export interface ModelOptionComparison {
  modelId: string;
  modelName: string;
  provider: ModelSpec['provider'];
  providerName: string;
  qualityTier: ModelTier;
  /** Standard uncached, non-batch monthly list cost for apples-to-apples comparison. */
  baselineMonthlyCost: number;
  /** Monthly cost on this model after caching + batch (without routing or Meterline 20%). */
  optimizedMonthlyCost: number;
  savingsVsCurrentMonthly: number;
  isCurrent: boolean;
  isRecommended: boolean;
  tradeOff: string;
  benchmarkNote: string;
  pricingUrl: string;
}

export interface RoutingPlan {
  enabled: boolean;
  easyShare: number;
  routerModelId: string | null;
  routerModelName: string | null;
  reason: string;
}

export interface LineOptimizationResult {
  line: WorkloadLineInput;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  routingPlan: RoutingPlan;
  currentMonthlyCost: number;
  downgradeSavingsMonthly: number;
  routingSavingsMonthly: number;
  cachingSavingsMonthly: number;
  batchSavingsMonthly: number;
  optimisedSelfServeMonthly: number;
  committedSavingsMonthly: number;
  optimisedWithMeterlineMonthly: number;
  totalSavingsMonthly: number;
  totalSavingsAnnual: number;
  selfServeSavingsAnnual: number;
  savingsPct: number;
  /** Sequential waterfall proving zero double-counting. */
  waterfall: LeverStep[];
  /** One-sentence plain-English reason for the primary recommendation. */
  summaryReason: string;
  /** Top 3 eligible model options ranked by optimized cost. */
  topOptions: ModelOptionComparison[];
  /** Flags if user already picked the cheapest valid model & best pricing. */
  alreadyOptimal: boolean;
}

export type CtaTier = 'enterprise_meterline' | 'standard' | 'already_efficient';

export interface WorkloadOptimizationReport {
  lines: LineOptimizationResult[];
  totals: {
    currentMonthlyCost: number;
    downgradeSavingsMonthly: number;
    routingSavingsMonthly: number;
    cachingSavingsMonthly: number;
    batchSavingsMonthly: number;
    optimisedSelfServeMonthly: number;
    committedSavingsMonthly: number;
    optimisedWithMeterlineMonthly: number;
    totalSavingsMonthly: number;
    totalSavingsAnnual: number;
    selfServeSavingsAnnual: number;
    savingsPct: number;
  };
  leverTotals: Record<LeverName, number>;
  ctaTier: CtaTier;
  qualityRequirementSummary: Record<QualityRequirement, number>;
  taskTypeSummary: Partial<Record<TaskType, number>>;
  meterlineDiscountRate: number;
  pricingCheckedDate: string;
}
