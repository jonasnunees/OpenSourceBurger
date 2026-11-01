/**
 * Valida valores monetários em centavos e converte valores recebidos em reais.
 * Usar inteiros em centavos evita frações imprecisas nos cálculos usuais de dinheiro.
 */
import type { Money } from '../types/money';

/** Valores monetários internos são números inteiros não negativos em centavos de real. */
export function money(cents: number): Money {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new RangeError('Money must be nonnegative safe integer cents');
  }
  return cents as Money;
}

/** Converte para centavos os preços recebidos em reais de integrações ou dados antigos. */
export function moneyFromReais(reais: number): Money {
  if (!Number.isFinite(reais) || reais < 0) throw new RangeError('Invalid price');
  return money(Math.round((reais + Number.EPSILON) * 100));
}
