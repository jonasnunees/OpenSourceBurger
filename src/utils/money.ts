import type { Money } from '../types/money';

/** Domain money is always nonnegative integer BRL cents. */
export function money(cents: number): Money {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new RangeError('Money must be nonnegative safe integer cents');
  }
  return cents as Money;
}

/** Boundary conversion for legacy/API prices expressed in reais. */
export function moneyFromReais(reais: number): Money {
  if (!Number.isFinite(reais) || reais < 0) throw new RangeError('Invalid price');
  return money(Math.round((reais + Number.EPSILON) * 100));
}
