import type { Payment } from '../types/order';
import { sendApiData } from './api-client.ts';
import { ApiError } from '../types/api.ts';

export interface CheckoutResult {
  id: string;
  code: string;
  total_cents: number;
  subtotal_cents: number;
  delivery_fee_cents: number;
  discount_cents: number;
}
export const cardBrands = ['Visa', 'Mastercard', 'Elo', 'Hipercard', 'Amex', 'Cabal'];
export function paymentError(payment: Payment, total: number, delivery: boolean) {
  if (delivery && payment.method === 'at-store')
    return 'Selecione a forma de pagamento da entrega.';
  if (
    (payment.method === 'credit-card' || payment.method === 'debit-card') &&
    !cardBrands.includes(payment.brand)
  )
    return 'Selecione a bandeira do cartão.';
  if (
    payment.method === 'cash' &&
    payment.changeFor !== undefined &&
    (!Number.isSafeInteger(payment.changeFor) || payment.changeFor < total)
  )
    return 'O valor para troco deve cobrir o total do pedido.';
  return '';
}
// Persist before sending: retries after a lost response reuse the same request.
export async function submitCheckout(order: unknown, token?: string) {
  const serialized = JSON.stringify(order);
  const key = 'osb-react-checkout-request-v1';
  const previous = JSON.parse(sessionStorage.getItem(key) ?? 'null') as {
    payload: string;
    requestKey: string;
  } | null;
  if (previous && previous.payload !== serialized)
    throw new Error(
      'Há um envio sem confirmação. Tente novamente com os mesmos dados antes de alterar o pedido.',
    );
  const attempt =
    previous?.payload === serialized
      ? previous
      : { payload: serialized, requestKey: crypto.randomUUID() };
  sessionStorage.setItem(key, JSON.stringify(attempt));
  try {
    const result = await sendApiData<CheckoutResult>(
      '/api/checkout',
      'POST',
      { requestKey: attempt.requestKey, order },
      token,
    );
    try {
      sessionStorage.removeItem(key);
    } catch {
      // A storage failure must not turn a committed order into a failed submission.
    }
    return result;
  } catch (error) {
    if (error instanceof ApiError && error.status >= 400 && error.status < 500)
      sessionStorage.removeItem(key);
    throw error;
  }
}
