import { ImageResponse } from 'next/og';
import { formatUsd } from '@/lib/engine/optimizer';
import { toPublicReport } from '@/lib/reports/sanitize';
import { getReportStore } from '@/lib/reports/store';

export const alt = 'TokenTrim by Meterline — LLM Cost Optimization Report';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const stored = await getReportStore().getById(id);

  if (!stored) {
    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: '72px',
            background: '#0f172a',
            color: '#f8fafc',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <div style={{ fontSize: 28, color: '#34d399', fontWeight: 700, marginBottom: 20 }}>
            TokenTrim by Meterline
          </div>
          <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.1 }}>
            Cut your LLM API bill without guessing.
          </div>
        </div>
      ),
      { ...size }
    );
  }

  const publicReport = toPublicReport(stored);
  const { totals, ctaTier } = publicReport.report;
  const primaryModel = publicReport.report.lines[0]?.currentModel.name ?? 'LLM Stack';
  const lineCount = publicReport.lines.length;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: 'linear-gradient(135deg, #0f172a 0%, #064e3b 100%)',
          color: '#ffffff',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        {/* Top brand bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 12,
                background: '#10b981',
                color: '#022c22',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 24,
                fontWeight: 800,
              }}
            >
              TT
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em' }}>
                TokenTrim
              </div>
              <div style={{ fontSize: 18, color: '#a7f3d0' }}>by Meterline</div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              padding: '10px 20px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.12)',
              fontSize: 20,
              color: '#ecfdf5',
              fontWeight: 600,
            }}
          >
            {`${lineCount} workflow${lineCount > 1 ? 's' : ''} · Zero double-counting`}
          </div>
        </div>

        {/* Center savings callout */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            style={{
              display: 'flex',
              fontSize: 24,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: '#6ee7b7',
              fontWeight: 700,
            }}
          >
            {ctaTier === 'already_efficient' ? 'Honest LLM Cost Audit' : 'Potential Annual Savings'}
          </div>

          <div
            style={{
              display: 'flex',
              fontSize: ctaTier === 'already_efficient' ? 74 : 112,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              lineHeight: 1.02,
              color: '#ffffff',
            }}
          >
            {ctaTier === 'already_efficient'
              ? 'Already lean stack'
              : `${formatUsd(totals.totalSavingsAnnual)}/yr`}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 30, color: '#d1fae5' }}>
            <span style={{ display: 'flex' }}>{`${formatUsd(totals.currentMonthlyCost)}/mo`}</span>
            <span style={{ display: 'flex', color: '#34d399' }}>→</span>
            <span style={{ display: 'flex', color: '#ffffff', fontWeight: 700 }}>
              {`${formatUsd(totals.optimisedWithMeterlineMonthly)}/mo`}
            </span>
            {totals.savingsPct > 0 && (
              <span
                style={{
                  display: 'flex',
                  marginLeft: 12,
                  padding: '6px 18px',
                  borderRadius: 999,
                  background: '#10b981',
                  color: '#022c22',
                  fontSize: 24,
                  fontWeight: 800,
                }}
              >
                {`−${totals.savingsPct.toFixed(0)}%`}
              </span>
            )}
          </div>
        </div>

        {/* Footer metadata */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid rgba(255,255,255,0.18)',
            paddingTop: 24,
            fontSize: 20,
            color: '#cbd5e1',
          }}
        >
          <span style={{ display: 'flex' }}>{`Audited stack incl. ${primaryModel}`}</span>
          <span style={{ display: 'flex' }}>Public report · Email & company stripped</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
