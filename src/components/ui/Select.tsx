/**
 * Lista de seleção reutilizável com identificação do campo e indicação de erro.
 */
import { useId } from 'react';
import type { SelectHTMLAttributes } from 'react';
export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: string;
  error?: string;
};
export function Select({
  label,
  hint,
  error,
  id,
  className = '',
  children,
  'aria-describedby': describedBy,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const message = error || hint;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={fieldId} className="text-sm font-semibold">
        {label}
      </label>
      <select
        {...props}
        id={fieldId}
        aria-describedby={
          [describedBy, message ? `${fieldId}-message` : undefined].filter(Boolean).join(' ') ||
          undefined
        }
        aria-invalid={error ? true : props['aria-invalid']}
        className={`ui-field ${error ? 'border-danger' : ''} ${className}`}
      >
        {children}
      </select>
      {message && (
        <p id={`${fieldId}-message`} className={`text-sm ${error ? 'text-danger' : 'text-muted'}`}>
          {message}
        </p>
      )}
    </div>
  );
}
