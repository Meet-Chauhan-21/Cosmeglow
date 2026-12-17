import React from 'react';

type Tone = 'green' | 'amber' | 'red' | 'blue' | 'gray';

const toneClasses: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
  blue: 'bg-blue-50 text-blue-700',
  gray: 'bg-slate-100 text-slate-600',
};

const statusTones: Record<string, Tone> = {
  active: 'green',
  paid: 'green',
  confirmed: 'green',
  delivered: 'green',
  verified: 'green',
  connected: 'green',
  'in stock': 'green',
  pending: 'amber',
  low: 'amber',
  'low stock': 'amber',
  failed: 'red',
  cancelled: 'red',
  'out of stock': 'red',
  disconnected: 'red',
  shipped: 'blue',
  'in transit': 'blue',
  authorized: 'blue',
  processing: 'blue',
};

const labels: Record<string, string> = { inactive: 'Hidden', low: 'Low stock' };

const sentenceCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();

interface StatusBadgeProps {
  status: string;
  label?: string;
  /** Overrides the colour picked from the status */
  tone?: Tone;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, tone }) => {
  const key = (status || '').toLowerCase();
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium whitespace-nowrap ${
        toneClasses[tone || statusTones[key] || 'gray']
      }`}
    >
      {label || labels[key] || sentenceCase(status || '')}
    </span>
  );
};

export default StatusBadge;
