import React from 'react';
import { motion } from 'motion/react';

export const BarChartCard: React.FC<{
  title: string;
  subtitle?: string;
  items: Array<{ label: string; value: number; max?: number; displayValue?: string }>;
  accentColor?: string;
}> = ({ title, subtitle, items, accentColor = '#0F294A' }) => {
  const maxVal = Math.max(...items.map((i) => i.max ?? i.value), 1);

  return (
    <div className="bg-white border border-[#0F294A]/12 rounded-xl p-5 space-y-4">
      <div>
        <h3 className="font-serif text-lg font-semibold text-[#0F294A]">{title}</h3>
        {subtitle && <p className="text-xs text-[#525B66] mt-0.5">{subtitle}</p>}
      </div>

      <div className="space-y-3">
        {items.map((item) => {
          const pct = Math.min(100, Math.round((item.value / maxVal) * 100));
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#1E242B]">{item.label}</span>
                <span className="font-mono tabular-nums text-[#525B66]">
                  {item.displayValue ?? item.value}
                </span>
              </div>
              <div className="h-2.5 w-full bg-[#ECE9DF] rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full rounded-full"
                  style={{ backgroundColor: accentColor }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const DonutMetricCard: React.FC<{
  title: string;
  subtitle?: string;
  segments: Array<{ label: string; value: number; color: string }>;
  centerLabel: string;
  centerValue: string;
}> = ({ title, subtitle, segments, centerLabel, centerValue }) => {
  const total = Math.max(
    segments.reduce((acc, s) => acc + s.value, 0),
    1
  );
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="bg-white border border-[#0F294A]/12 rounded-xl p-5 space-y-4">
      <div>
        <h3 className="font-serif text-lg font-semibold text-[#0F294A]">{title}</h3>
        {subtitle && <p className="text-xs text-[#525B66] mt-0.5">{subtitle}</p>}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90" aria-hidden="true">
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="#ECE9DF"
              strokeWidth="12"
            />
            {segments.map((seg) => {
              const frac = seg.value / total;
              const dash = frac * circumference;
              const offset = cumulativeOffset;
              cumulativeOffset += dash;
              return (
                <circle
                  key={seg.label}
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="12"
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono tabular-nums text-lg font-semibold text-[#0F294A]">
              {centerValue}
            </span>
            <span className="text-[11px] text-[#525B66]">{centerLabel}</span>
          </div>
        </div>

        <ul className="flex-1 w-full space-y-2 text-xs">
          {segments.map((seg) => (
            <li key={seg.label} className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-[#1E242B]">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: seg.color }}
                  aria-hidden="true"
                />
                <span>{seg.label}</span>
              </span>
              <span className="font-mono tabular-nums font-medium text-[#0F294A]">
                {seg.value.toLocaleString('en-IN')}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
