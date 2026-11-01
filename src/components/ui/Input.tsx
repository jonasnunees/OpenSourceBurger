/**
 * Campo de entrada reutilizável com rótulo, orientação e mensagem de erro associados.
 */
import type { InputHTMLAttributes } from 'react';
import { useId } from 'react';

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  warning?: string;
  hint?: string;
};
export function Input({
  label,
  error,
  warning,
  hint,
  id,
  className = '',
  'aria-describedby': describedBy,
  ...props
}: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const message = error || warning || hint;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={fieldId} className="text-sm font-semibold">
        {label}
      </label>
      <input
        {...props}
        id={fieldId}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={
          [describedBy, message ? `${fieldId}-message` : undefined].filter(Boolean).join(' ') ||
          undefined
        }
        className={`ui-field ${error ? 'border-danger' : warning ? 'border-warning' : ''} ${className}`}
      />
      {message && (
        <p
          id={`${fieldId}-message`}
          className={`text-sm ${error ? 'text-danger' : warning ? 'text-warning' : 'text-muted'}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
