import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

/** "← Orders" link above a detail page. */
export const BackLink: React.FC<{ to: string; children: React.ReactNode; className?: string }> = ({
  to,
  children,
  className = 'mb-4',
}) => (
  <Link
    to={to}
    className={`w-fit inline-flex items-center gap-1.5 py-1 text-sm text-slate-500 hover:text-slate-900 transition-colors ${className}`}
  >
    <ArrowLeft size={16} />
    {children}
  </Link>
);

export default BackLink;
