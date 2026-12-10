import { useState } from 'react';

export interface BarDatum {
  label: string;
  value: number;
  secondaryValue?: number;
  hint?: string;
}

export function BarComparisonChart({
  title,
  subtitle,
  data,
  primaryLabel,
  secondaryLabel,
  valuePrefix = '',
}: {
  title: string;
  subtitle?: string;
  data: BarDatum[];
  primaryLabel: string;
  secondaryLabel?: string;
  valuePrefix?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.value, d.secondaryValue ?? 0])
  );

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
            {primaryLabel}
          </span>
          {secondaryLabel && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 inline-block" />
              {secondaryLabel}
            </span>
          )}
        </div>
      </div>

      <div className="relative">
        <div className="grid grid-cols-6 gap-3 items-end h-48 pt-6 pb-2 border-b border-slate-200">
          {data.map((item, idx) => {
            const h1 = Math.max(4, Math.round((item.value / maxVal) * 100));
            const h2 =
              item.secondaryValue !== undefined
                ? Math.max(4, Math.round((item.secondaryValue / maxVal) * 100))
                : null;
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={item.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="relative flex flex-col items-center h-full justify-end group cursor-default"
              >
                {isHovered && (
                  <div className="absolute -top-8 z-10 bg-slate-900 text-white text-[11px] font-mono tabular-nums px-2 py-1 rounded whitespace-nowrap pointer-events-none">
                    {valuePrefix}
                    {item.value.toLocaleString()}
                    {item.secondaryValue !== undefined
                      ? ` / ${valuePrefix}${item.secondaryValue.toLocaleString()}`
                      : ''}
                  </div>
                )}
                <div className="w-full flex items-end justify-center gap-1.5 h-full">
                  <div
                    style={{ height: `${h1}%` }}
                    className={`w-full max-w-[22px] rounded-t-sm transition-opacity ${
                      isHovered ? 'bg-teal-800' : 'bg-teal-700'
                    }`}
                  />
                  {h2 !== null && (
                    <div
                      style={{ height: `${h2}%` }}
                      className={`w-full max-w-[22px] rounded-t-sm transition-opacity ${
                        isHovered ? 'bg-slate-400' : 'bg-slate-300'
                      }`}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-6 gap-3 pt-2">
          {data.map((item) => (
            <div
              key={item.label}
              className="text-center text-xs text-slate-500 truncate tabular-nums"
              title={item.label}
            >
              {item.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export interface DistributionSegment {
  label: string;
  count: number;
  colorClass: string;
  strokeColor: string;
}

export function PortfolioBreakdownChart({
  title,
  subtitle,
  segments,
}: {
  title: string;
  subtitle?: string;
  segments: DistributionSegment[];
}) {
  const total = segments.reduce((sum, s) => sum + s.count, 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90" aria-hidden="true">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="transparent"
              stroke="#F1F5F9"
              strokeWidth="16"
            />
            {total > 0 &&
              segments.map((seg) => {
                const segLength = (seg.count / total) * circumference;
                const dashArray = `${segLength} ${circumference - segLength}`;
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += segLength;
                if (seg.count === 0) return null;
                return (
                  <circle
                    key={seg.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="transparent"
                    stroke={seg.strokeColor}
                    strokeWidth="16"
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-semibold text-slate-900 tabular-nums font-display">
              {total}
            </span>
            <span className="text-[11px] text-slate-500">Total</span>
          </div>
        </div>

        <div className="flex-1 w-full divide-y divide-slate-100">
          {segments.map((seg) => {
            const pct = total > 0 ? Math.round((seg.count / total) * 100) : 0;
            return (
              <div key={seg.label} className="py-2 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${seg.colorClass}`} />
                  <span className="text-sm text-slate-700 truncate">{seg.label}</span>
                </div>
                <div className="text-sm font-mono tabular-nums text-slate-900 shrink-0">
                  {seg.count}{' '}
                  <span className="text-xs text-slate-400">({pct}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
