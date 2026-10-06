import type { ButtonHTMLAttributes } from 'react';

const variants = {
  primary: 'bg-brand text-page hover:bg-brand-hover',
  secondary: 'border border-white/20 bg-surface text-white hover:bg-white/10',
  ghost: 'text-brand hover:bg-brand/10',
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  loading?: boolean;
};

export function Button({
  variant = 'primary',
  loading = false,
  disabled,
  children,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 py-3 font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
    >
      {loading ? 'Aguarde…' : children}
    </button>
  );
}
