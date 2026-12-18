import { z } from 'zod';
import { getModelById } from './catalog';

export const providerIdSchema = z.enum([
  'openai',
  'anthropic',
  'google',
  'mistral',
  'deepseek',
  'groq',
  'together',
]);

export const taskTypeSchema = z.enum([
  'chat',
  'classification',
  'summarisation',
  'code',
  'rag',
  'agentic',
]);

export const qualityRequirementSchema = z.enum([
  'must_stay_frontier',
  'good_enough',
  'cheapest_that_works',
]);

export const inferredFieldSchema = z.enum([
  'provider',
  'modelId',
  'requestsPerMonth',
  'avgInputTokens',
  'avgOutputTokens',
  'taskType',
  'qualityRequirement',
  'repeatedPrefixShare',
  'batchEligibleShare',
]);

export const workloadLineSchema = z
  .object({
    id: z.string().min(1).max(64),
    label: z.string().trim().min(1).max(120),
    provider: providerIdSchema,
    modelId: z.string().min(1).max(80),
    requestsPerMonth: z.number().int().min(1).max(500_000_000),
    avgInputTokens: z.number().int().min(1).max(2_000_000),
    avgOutputTokens: z.number().int().min(1).max(500_000),
    taskType: taskTypeSchema,
    qualityRequirement: qualityRequirementSchema,
    repeatedPrefixShare: z.number().min(0).max(0.95),
    batchEligibleShare: z.number().min(0).max(1),
  })
  .superRefine((line, ctx) => {
    const model = getModelById(line.modelId);
    if (!model) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Unknown modelId: ${line.modelId}`,
        path: ['modelId'],
      });
      return;
    }
    if (model.provider !== line.provider) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Model ${line.modelId} belongs to ${model.provider}, not ${line.provider}`,
        path: ['provider'],
      });
    }
  });

export const intakeLineSchema = workloadLineSchema.safeExtend({
  inferredFields: z.array(inferredFieldSchema).default([]),
  inferenceNotes: z.string().max(240).optional(),
});

export const intakeResponseSchema = z.object({
  lines: z.array(intakeLineSchema).min(1).max(10),
});

export type ValidatedIntakeResponse = z.infer<typeof intakeResponseSchema>;
