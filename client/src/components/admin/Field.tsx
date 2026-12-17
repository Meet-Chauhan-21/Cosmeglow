import React from 'react';
import RequiredMark from '../common/RequiredMark';

interface FieldProps {
  label: string;
  /** Adds the red star */
  required?: boolean;
  /** id of the input inside */
  htmlFor?: string;
  error?: string | false;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/** Form label, input and the help or error text under it. */
export const Field: React.FC<FieldProps> = ({
  label,
  required = false,
  htmlFor,
  error,
  hint,
  className = '',
  children,
}) => {
  const caption = (
    <>
      {label}
      {required && <> <RequiredMark /></>}
    </>
  );

  return (
    <div className={`min-w-0 ${className}`}>
      {htmlFor ? (
        <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700 mb-1.5">
          {caption}
        </label>
      ) : (
        <span className="block text-sm font-medium text-slate-700 mb-1.5">{caption}</span>
      )}
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  );
};

export default Field;
