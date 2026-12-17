export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'danger-outline' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-slate-900 text-white hover:bg-slate-700',
  secondary: 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:text-slate-900',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  'danger-outline': 'bg-white text-red-600 border border-red-200 hover:bg-red-50 hover:text-red-700',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs pointer-coarse:h-10',
  md: 'h-9 px-3.5 text-sm pointer-coarse:h-11',
  lg: 'h-10 px-4 text-sm pointer-coarse:h-11',
};

/** Looks of a button, also for links and file pickers that should look like one. */
export const buttonClass = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md') =>
  `inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]}`;
