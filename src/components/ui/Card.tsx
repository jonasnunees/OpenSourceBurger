import type { HTMLAttributes } from 'react';

export function Card({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...props} className={`rounded-xl border border-white/10 bg-surface p-6 ${className}`} />
  );
}
