import React from 'react';

interface DetailListProps {
  /** Label and value pairs; rows with an empty value are left out */
  rows: [string, React.ReactNode][];
}

/** Label on the left, value on the right. */
export const DetailList: React.FC<DetailListProps> = ({ rows }) => (
  <dl className="space-y-2.5 text-sm">
    {rows
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .map(([label, value]) => (
        <div key={label} className="flex items-start justify-between gap-4">
          <dt className="text-slate-500 shrink-0">{label}</dt>
          <dd className="text-slate-900 text-right min-w-0 break-words">{value}</dd>
        </div>
      ))}
  </dl>
);

export default DetailList;
