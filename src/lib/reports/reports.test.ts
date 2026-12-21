import { describe, expect, it } from 'vitest';
import { optimizeWorkload } from '../engine/optimizer';
import type { WorkloadLineInput } from '../models/types';
import { isValidReportId, toPublicReport } from './sanitize';
import { MemoryReportStore, SAMPLE_REPORT_ID } from './store';

const sampleLines: WorkloadLineInput[] = [
  {
    id: 'line-1',
    label: 'Support Bot',
    provider: 'openai',
    modelId: 'gpt-6.3-astra',
    requestsPerMonth: 20_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 300,
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    repeatedPrefixShare: 0.5,
    batchEligibleShare: 0,
  },
];

describe('reports — PII stripping and storage', () => {
  it('strictly strips email, companyName, role, and spendBand from public report projections', () => {
    const publicView = toPublicReport({
      id: 'abc12345',
      createdAt: '2026-12-21T12:00:00.000Z',
      lines: sampleLines,
      report: optimizeWorkload(sampleLines),
      lead: {
        email: 'founder@acme.io',
        companyName: 'Acme Corp',
        role: 'CTO',
        monthlySpendBand: '$5k-$20k',
      },
    });

    const serialized = JSON.stringify(publicView);
    expect(serialized).not.toContain('founder@acme.io');
    expect(serialized).not.toContain('Acme Corp');
    expect(serialized).not.toContain('CTO');
    expect(serialized).not.toContain('$5k-$20k');
    expect('lead' in publicView).toBe(false);
    expect(publicView.report.totals.totalSavingsAnnual).toBeGreaterThan(0);
    expect(publicView.lines[0].modelId).toBe('gpt-6.3-astra');
  });

  it('rejects malformed or path-traversal report IDs', () => {
    expect(isValidReportId(SAMPLE_REPORT_ID)).toBe(true);
    expect(isValidReportId('AbC_123-xyz')).toBe(true);
    expect(isValidReportId('../etc/passwd')).toBe(false);
    expect(isValidReportId('a')).toBe(false);
    expect(isValidReportId('<script>alert(1)</script>')).toBe(false);
  });

  it('stores reports, attaches private leads, and seeds the public sample report', async () => {
    const store = new MemoryReportStore({ seedSample: true });
    const sample = await store.getById(SAMPLE_REPORT_ID);
    expect(sample).not.toBeNull();
    expect(sample?.report.lines).toHaveLength(2);

    await store.create({
      id: 'custom_01',
      createdAt: '2026-12-21T12:00:00.000Z',
      lines: sampleLines,
      report: optimizeWorkload(sampleLines),
    });

    const updated = await store.attachLead('custom_01', {
      email: 'eng@startup.dev',
      companyName: 'Startup Inc',
    });
    expect(updated?.lead?.email).toBe('eng@startup.dev');

    const safePublic = toPublicReport(updated!);
    expect(JSON.stringify(safePublic)).not.toContain('eng@startup.dev');
  });

  it('evicts oldest non-sample entry when maxRecords limit is reached', async () => {
    const store = new MemoryReportStore({ maxRecords: 3, seedSample: true });
    const baseReport = optimizeWorkload(sampleLines);

    await store.create({ id: 'report_01', createdAt: '2026-12-21T01:00:00Z', lines: sampleLines, report: baseReport });
    await store.create({ id: 'report_02', createdAt: '2026-12-21T02:00:00Z', lines: sampleLines, report: baseReport });
    await store.create({ id: 'report_03', createdAt: '2026-12-21T03:00:00Z', lines: sampleLines, report: baseReport });

    expect(await store.getById(SAMPLE_REPORT_ID)).not.toBeNull();
    expect(await store.getById('report_01')).toBeNull();
    expect(await store.getById('report_03')).not.toBeNull();
  });
});
