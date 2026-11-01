/**
 * Envia o pedido e recupera seu comprovante.
 * Salva uma identificação da tentativa para que repetir um envio sem resposta não duplique o pedido.
 */
import type { Payment } from '../types/order';
import { sendApiData } from './api-client.ts';
import type { ApiToken } from './api-client.ts';
import { ApiError } from '../types/api.ts';
import type { Address } from '../types/address';
import type { RedeemedReward } from '../types/loyalty';

export interface OrderReceipt extends CheckoutResult {
  created_at: string;
  status: string;
  customer_name: string;
  fulfillment: 'pickup' | 'local' | 'delivery';
  address_snapshot: Address | null;
  payment: Payment;
  notes: string;
  coupon_code: string | null;
  data: {
    reward?: RedeemedReward;
    items: {
      name: string;
      quantity: number;
      unitPrice: number;
      selections: { name: string }[];
      notes: string;
    }[];
  };
}
const receiptKey = 'osb-react-order-receipt-v1';
let lastRequestKey: string | null = null;
// Recupera a identificação do último envio confirmado, priorizando a cópia mantida em memória.
export function confirmationRequestKey() {
  try {
    return lastRequestKey ?? sessionStorage.getItem(receiptKey);
  } catch {
    return lastRequestKey;
  }
}
// Busca o comprovante no servidor usando a chave do envio, sem reconstruir os valores no navegador.
export function loadConfirmation(token?: ApiToken) {
  const requestKey = confirmationRequestKey();
  if (!requestKey) return Promise.resolve(null);
  return sendApiData<OrderReceipt>('/api/order-confirmation', 'POST', { requestKey }, token);
}

export interface CheckoutResult {
  id: string;
  code: string;
  total_cents: number;
  subtotal_cents: number;
  delivery_fee_cents: number;
  discount_cents: number;
}
export const cardBrands = ['Visa', 'Mastercard', 'Elo', 'Hipercard', 'Amex', 'Cabal'];
// Verifica a modalidade de pagamento, a bandeira do cartão e se o valor para troco cobre o total.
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
// Salva a tentativa antes de enviar: se a resposta se perder, a repetição reutiliza sua identificação.
export async function submitCheckout(order: unknown, token?: ApiToken) {
  const serialized = JSON.stringify(order);
  const key = 'osb-react-checkout-request-v1';
  const previous = JSON.parse(sessionStorage.getItem(key) ?? 'null') as {
    payload: string;
    requestKey: string;
  } | null;
  // Bloqueia um pedido diferente enquanto o envio anterior não tem resposta conclusiva.
  if (previous && previous.payload !== serialized)
    throw new Error(
      'Há um envio sem confirmação. Tente novamente com os mesmos dados antes de alterar o pedido.',
    );
  // Reutiliza a mesma chave ao repetir os mesmos dados; uma compra nova recebe uma chave aleatória.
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
    if (!result?.id || !result.code)
      throw new Error('Não foi possível confirmar o registro do pedido. Tente novamente.');
    lastRequestKey = attempt.requestKey;
    try {
      sessionStorage.setItem(receiptKey, attempt.requestKey);
      sessionStorage.removeItem(key);
    } catch {
      // Uma falha ao salvar no navegador não desfaz um pedido já registrado no servidor.
    }
    return result;
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status >= 400 &&
      error.status < 500 &&
      error.status !== 401
    )
      sessionStorage.removeItem(key);
    throw error;
  }
}

// A recuperação usa os dados originais do envio, inclusive após navegar ou recarregar a página.
export function pendingCheckoutOrder(): { items: unknown[] } | null {
  try {
    const value = JSON.parse(sessionStorage.getItem('osb-react-checkout-request-v1') ?? 'null') as {
      payload: string;
      requestKey: string;
    } | null;
    if (!value || typeof value.payload !== 'string' || typeof value.requestKey !== 'string')
      return null;
    const order = JSON.parse(value.payload) as { items: unknown[] };
    return Array.isArray(order.items) ? order : null;
  } catch {
    return null;
  }
}
