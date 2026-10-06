import type { Money } from '../types/money';
import { money } from './money.ts';

const currencyFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatCurrency(value: Money): string {
  return currencyFormatter.format(money(value) / 100);
}
