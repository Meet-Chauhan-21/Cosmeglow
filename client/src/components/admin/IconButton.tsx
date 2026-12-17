import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Loader2 } from 'lucide-react';

interface IconButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'title'> {
  icon: LucideIcon;
  /** Said by screen readers and shown as a tooltip */
  label: string;
  tone?: 'default' | 'danger';
  loading?: boolean;
}

/** Small icon-only button for table rows and toolbars. */
export const IconButton: React.FC<IconButtonProps> = ({
  icon: Icon,
  label,
  tone = 'default',
  loading = false,
  disabled,
  className = '',
  ...props
}) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    disabled={disabled || loading}
    className={`inline-flex items-center justify-center w-8 h-8 pointer-coarse:w-10 pointer-coarse:h-10 rounded-lg shrink-0 text-slate-500 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
      tone === 'danger' ? 'hover:bg-red-50 hover:text-red-600' : 'hover:bg-slate-100 hover:text-slate-900'
    } ${className}`}
    {...props}
  >
    {loading ? <Loader2 size={16} className="animate-spin" /> : <Icon size={16} />}
  </button>
);

export default IconButton;
