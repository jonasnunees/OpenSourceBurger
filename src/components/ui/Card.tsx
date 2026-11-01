/**
 * Agrupa um conteúdo em um cartão visual reutilizável, preservando os atributos recebidos.
 */
import type { HTMLAttributes } from 'react';

export function Card({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={`rounded-xl border border-line bg-surface p-6 ${className}`} />;
}
