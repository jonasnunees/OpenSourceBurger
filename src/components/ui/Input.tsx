import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

export function Input({
  label,
  error,
  hint,
  id,
  className = '',
  'aria-describedby': describedBy,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const message = error ?? hint;
  const description =
    [describedBy, message ? `${inputId}-message` : undefined].filter(Boolean).join(' ') ||
    undefined;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-semibold">
        {label}
      </label>
      <input
        {...props}
        id={inputId}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={description}
        className={`min-h-13 w-full rounded-lg border bg-[#1e2028] px-4 text-white placeholder:text-muted focus:border-brand disabled:opacity-50 ${error ? 'border-danger' : 'border-white/15'} ${className}`}
      />
      {message && (
        <p id={`${inputId}-message`} className={`text-sm ${error ? 'text-danger' : 'text-muted'}`}>
          {message}
        </p>
      )}
    </div>
  );
}
