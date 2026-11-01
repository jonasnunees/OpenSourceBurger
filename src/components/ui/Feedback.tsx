/**
 * Padroniza as mensagens de erro, aviso, carregamento e ausência de resultados.
 */
import type { ReactNode } from 'react';
const tones = {
  warning: 'border-warning/40 text-warning',
  error: 'border-danger/40 text-danger',
  success: 'border-success/40 text-success',
};
export type FeedbackProps = {
  tone?: keyof typeof tones;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
};
export function Feedback({ tone = 'warning', title, children, action }: FeedbackProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`space-y-2 rounded-lg border bg-surface p-4 ${tones[tone]}`}
    >
      <p className="font-bold">{title}</p>
      {children && <div className="text-sm text-content">{children}</div>}
      {action}
    </div>
  );
}
export function LoadingState({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 p-6 text-muted">
      <span
        aria-hidden="true"
        className="size-5 rounded-full border-2 border-line border-t-brand motion-safe:animate-spin"
      />
      {label}
    </div>
  );
}
export function EmptyState({ title, children, action }: Omit<FeedbackProps, 'tone'>) {
  return (
    <div className="space-y-3 p-6 text-center">
      <h3 className="font-display text-3xl font-bold">{title}</h3>
      {children && <div className="text-muted">{children}</div>}
      {action}
    </div>
  );
}
