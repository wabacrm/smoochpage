import React, { useState } from 'react';
import type { RevenueSeriesPoint } from '../types';

export const RevenueTrendChart: React.FC<{ series: RevenueSeriesPoint[] }> = ({ series }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!series || series.length === 0) {
    return (
      <div style={{ padding: '32px 12px', textAlign: 'center', color: '#64748b', fontSize: 13 }}>
        No order activity recorded in this window.
      </div>
    );
  }

  const maxRev = Math.max(100, ...series.map((p) => p.revenue_inr));
  const width = 640;
  const height = 180;
  const padL = 38;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const barW = Math.max(4, Math.min(22, plotW / series.length - 3));

  const hovered = hoverIdx !== null ? series[hoverIdx] : null;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 22, marginBottom: 6 }}>
        <span style={{ fontSize: 12, color: '#64748b' }}>Daily captured revenue (INR)</span>
        {hovered ? (
          <span style={{ fontSize: 12, fontWeight: 600, color: '#0f172a' }}>
            {hovered.label}: ₹{hovered.revenue_inr.toLocaleString('en-IN')} ({hovered.orders_paid} paid / {hovered.orders_total} total)
          </span>
        ) : (
          <span style={{ fontSize: 12, color: '#94a3b8' }}>Hover bars for daily breakdown</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        role="img"
        aria-label="Daily captured revenue chart"
      >
        {[0, 0.5, 1].map((pct) => {
          const y = padT + plotH - pct * plotH;
          const val = Math.round(maxRev * pct);
          return (
            <g key={pct}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
              <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                ₹{val}
              </text>
            </g>
          );
        })}

        {series.map((pt, idx) => {
          const slotW = plotW / series.length;
          const x = padL + idx * slotW + (slotW - barW) / 2;
          const barH = Math.max(pt.revenue_inr > 0 ? 4 : 1.5, (pt.revenue_inr / maxRev) * plotH);
          const y = padT + plotH - barH;
          const isHover = hoverIdx === idx;
          const showLabel = idx === 0 || idx === series.length - 1 || idx % Math.max(1, Math.floor(series.length / 5)) === 0;

          return (
            <g
              key={pt.date}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={3}
                fill={pt.revenue_inr > 0 ? (isHover ? '#4338ca' : '#4f46e5') : '#e2e8f0'}
              />
              {showLabel && (
                <text x={x + barW / 2} y={height - 6} textAnchor="middle" fontSize="10" fill="#64748b">
                  {pt.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const HorizontalBreakdownChart: React.FC<{
  items: { label: string; value: number; displayValue: string; color: string }[];
  emptyText?: string;
}> = ({ items, emptyText = 'No data available.' }) => {
  const total = items.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  if (total <= 0) {
    return <div style={{ padding: '24px 0', color: '#64748b', fontSize: 13 }}>{emptyText}</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {items.map((item) => {
        const pct = Math.round((Math.max(0, item.value) / total) * 100);
        return (
          <div key={item.label}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
              <span style={{ fontWeight: 600, color: '#334155', textTransform: 'capitalize' }}>{item.label}</span>
              <span style={{ color: '#64748b' }}>
                {item.displayValue} ({pct}%)
              </span>
            </div>
            <div style={{ height: 8, background: '#f1f5f9', borderRadius: 999, overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: item.color, borderRadius: 999 }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};
