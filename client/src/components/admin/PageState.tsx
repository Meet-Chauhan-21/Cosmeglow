import React from 'react';
import Card from './Card';

/** Spinner shown while a page loads. */
export const PageLoading: React.FC = () => (
  <div className="flex items-center justify-center min-h-80" role="status" aria-label="Loading">
    <div className="w-8 h-8 border-2 border-slate-200 border-t-slate-700 rounded-full animate-spin" />
  </div>
);

/** Short message in place of a page that has nothing to show. */
export const PageMessage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Card>
    <div className="py-10 text-center text-sm text-slate-500 space-y-3">{children}</div>
  </Card>
);
