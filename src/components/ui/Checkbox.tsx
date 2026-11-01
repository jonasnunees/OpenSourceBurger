/**
 * Caixa de marcação reutilizável para escolhas que podem ser ativadas ou desativadas.
 */
import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';
export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: string;
  error?: string;
  hint?: string;
};
export function Checkbox({
  label,
  error,
  hint,
  id,
  className = '',
  'aria-describedby': describedBy,
  ...props
}: CheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;
  const message = error || hint;
  return (
    <div className="space-y-2">
      <label htmlFor={checkboxId} className="flex min-h-12 items-center gap-3">
        <input
          {...props}
          id={checkboxId}
          type="checkbox"
          aria-invalid={error ? true : props['aria-invalid']}
          aria-describedby={
            [describedBy, message ? `${checkboxId}-message` : undefined]
              .filter(Boolean)
              .join(' ') || undefined
          }
          className={`size-5 shrink-0 accent-brand disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
        />
        <span>{label}</span>
      </label>
      {message && (
        <p
          id={`${checkboxId}-message`}
          className={`text-sm ${error ? 'text-danger' : 'text-muted'}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
