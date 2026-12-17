import React from 'react';

interface CardProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
  /** Padding etc. of the content area */
  bodyClassName?: string;
}

export const Card: React.FC<CardProps> = ({
  children,
  title,
  subtitle,
  action,
  className = '',
  bodyClassName = 'p-4 sm:p-5',
}) => (
  <section className={`bg-white rounded-xl border border-slate-200 ${className}`}>
    {(title || subtitle || action) && (
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-100">
        <div className="min-w-0">
          {title && <h3 className="text-sm font-semibold text-slate-900">{title}</h3>}
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {action && <div className="flex items-center shrink-0">{action}</div>}
      </div>
    )}
    <div className={bodyClassName}>{children}</div>
  </section>
);

export default Card;
