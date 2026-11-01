/**
 * Botão reutilizável que padroniza a aparência e o estado de carregamento das ações.
 */
import type { ButtonHTMLAttributes } from 'react';

const variants = {
  primary: 'bg-brand text-page hover:bg-brand-hover',
  secondary: 'border border-line bg-surface text-content hover:bg-content/10',
  ghost: 'text-brand hover:bg-brand/10',
  danger: 'border border-danger text-danger hover:bg-danger/10',
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  loading?: boolean;
  loadingLabel?: string;
};

export function Button({
  variant = 'primary',
  loading = false,
  loadingLabel = 'Aguarde…',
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
      {loading && (
        <span
          aria-hidden="true"
          className="size-4 rounded-full border-2 border-current border-t-transparent motion-safe:animate-spin"
        />
      )}
      {loading ? loadingLabel : children}
    </button>
  );
}
