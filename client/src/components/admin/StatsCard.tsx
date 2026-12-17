import React from 'react';

interface StatsCardProps {
  title: string;
  value: string | number;
  /** One short line of context under the number */
  hint?: string;
}

export const StatsCard: React.FC<StatsCardProps> = ({ title, value, hint }) => (
  <div className="bg-white rounded-xl border border-slate-200 px-4 py-3.5 sm:px-5 sm:py-4 min-w-0">
    <p className="text-xs font-medium text-slate-500">{title}</p>
    <p className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 break-words">{value}</p>
    {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
  </div>
);

/** Two cards per row on phones, four on desktops. */
export const StatsGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">{children}</div>
);

export default StatsCard;
