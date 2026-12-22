import { z } from 'zod';
import { workloadLineSchema } from '../models/validation';

export const SPEND_BANDS = [
  'Under $500/mo',
  '$500 – $2k/mo',
  '$2k – $10k/mo',
  '$10k – $50k/mo',
  '$50k+/mo',
] as const;

export const leadSubmissionSchema = z
  .object({
    email: z.string().trim().email('Please enter a valid work or personal email.').max(160),
    companyName: z.string().trim().max(100).optional(),
    role: z.string().trim().max(80).optional(),
    monthlySpendBand: z.enum(SPEND_BANDS).optional(),
    alertOptIn: z.boolean().default(false),
    /** Honeypot field — legitimate browsers leave this empty. */
    website: z.string().max(200).optional(),
    reportId: z.string().trim().max(64).optional(),
    lines: z.array(workloadLineSchema).min(1).max(10).optional(),
  })
  .superRefine((val, ctx) => {
    if (!val.reportId && (!val.lines || val.lines.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Either reportId or workload lines must be provided.',
        path: ['reportId'],
      });
    }
  });

export type LeadSubmissionInput = z.infer<typeof leadSubmissionSchema>;
