/**
 * Busca o histórico de pedidos do cliente e confere os dados recebidos.
 * Transforma respostas externas em informações utilizáveis pela tela de pedidos.
 */
import { ApiError } from '../types/api.ts';
import type { Address } from '../types/address';
import type { Payment, OrderStatus } from '../types/order';
import { getApiData } from './api-client.ts';
import type { ApiToken } from './api-client.ts';
import type { RedeemedReward } from '../types/loyalty';

export interface OrderHistoryItem {
  name: string;
  quantity: number;
  unitPrice: number;
  selections: { name: string }[];
  notes: string;
}

export interface CustomerOrder {
  reward?: RedeemedReward;
  rating?: number | null;
  id: string;
  code: string;
  status: OrderStatus;
  fulfillment: 'delivery' | 'pickup' | 'local';
  payment: Payment;
  address: Address | null;
  createdAt: string;
  items: OrderHistoryItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPayment(value: unknown): value is Payment {
  if (!isRecord(value)) return false;
  if (value.method === 'cash')
    return value.changeFor === undefined || Number.isSafeInteger(value.changeFor);
  if (value.method === 'pix' || value.method === 'at-store') return true;
  return (
    (value.method === 'credit-card' || value.method === 'debit-card') &&
    typeof value.brand === 'string'
  );
}

function isAddress(value: unknown): value is Address {
  return (
    isRecord(value) &&
    ['id', 'recipient', 'postalCode', 'street', 'number', 'neighborhood', 'city', 'state'].every(
      (key) => typeof value[key] === 'string',
    ) &&
    ['complement', 'reference'].every(
      (key) => value[key] === undefined || typeof value[key] === 'string',
    )
  );
}

function readItem(value: unknown): OrderHistoryItem | null {
  if (!isRecord(value)) return null;
  const selections = value.selections;
  if (
    typeof value.name !== 'string' ||
    !Number.isSafeInteger(value.quantity) ||
    (value.quantity as number) < 1 ||
    !Number.isSafeInteger(value.unitPrice) ||
    (value.unitPrice as number) < 0 ||
    typeof value.notes !== 'string' ||
    !Array.isArray(selections) ||
    !selections.every((selection) => isRecord(selection) && typeof selection.name === 'string')
  )
    return null;
  return {
    name: value.name,
    quantity: value.quantity as number,
    unitPrice: value.unitPrice as number,
    selections: selections.map((selection) => ({ name: (selection as { name: string }).name })),
    notes: value.notes,
  };
}

function readOrder(value: unknown): CustomerOrder {
  if (!isRecord(value))
    throw new ApiError('INVALID_RESPONSE', 'O serviço retornou um pedido inválido.');
  if (
    value.rating !== undefined &&
    value.rating !== null &&
    (!Number.isInteger(value.rating) ||
      (value.rating as number) < 1 ||
      (value.rating as number) > 5)
  )
    throw new ApiError('INVALID_RESPONSE', 'O serviço retornou uma avaliação inválida.');
  const data = value.data;
  if (!isRecord(data))
    throw new ApiError('INVALID_RESPONSE', 'O serviço retornou um pedido inválido.');
  const items = data.items;
  const reward = data.reward;
  if (
    reward !== undefined &&
    (!isRecord(reward) ||
      typeof reward.id !== 'string' ||
      typeof reward.name !== 'string' ||
      !Number.isSafeInteger(reward.requiredPoints) ||
      (reward.requiredPoints as number) <= 0)
  )
    throw new ApiError('INVALID_RESPONSE', 'O serviço retornou um prêmio inválido.');
  const totals = data.totals;
  if (
    typeof value.id !== 'string' ||
    typeof value.code !== 'string' ||
    !['pending', 'preparing', 'out-for-delivery', 'completed', 'cancelled'].includes(
      value.status as string,
    ) ||
    !['delivery', 'pickup', 'local'].includes(value.fulfillment as string) ||
    !isPayment(value.payment) ||
    typeof value.createdAt !== 'string' ||
    Number.isNaN(Date.parse(value.createdAt)) ||
    !Array.isArray(items) ||
    !items.length ||
    !items.every((item) => readItem(item) !== null) ||
    !isRecord(totals) ||
    !['subtotal', 'deliveryFee', 'discount', 'total'].every(
      (key) => Number.isSafeInteger(totals[key]) && (totals[key] as number) >= 0,
    )
  ) {
    throw new ApiError('INVALID_RESPONSE', 'O serviço retornou um pedido inválido.');
  }

  const address = value.address;
  if (address !== null && !isAddress(address)) {
    throw new ApiError('INVALID_RESPONSE', 'O serviço retornou um endereço de pedido inválido.');
  }

  const orderTotals = totals as Record<'subtotal' | 'deliveryFee' | 'discount' | 'total', number>;
  return {
    id: value.id,
    reward: reward as RedeemedReward | undefined,
    rating: value.rating as number | null | undefined,
    code: value.code,
    status: value.status as OrderStatus,
    fulfillment: value.fulfillment as CustomerOrder['fulfillment'],
    payment: value.payment,
    address: address as Address | null,
    createdAt: value.createdAt,
    items: items.map((item) => readItem(item)!),
    subtotal: orderTotals.subtotal,
    deliveryFee: orderTotals.deliveryFee,
    discount: orderTotals.discount,
    total: orderTotals.total,
  };
}

export async function getOrders(
  token: ApiToken,
  signal?: AbortSignal,
  offset = 0,
): Promise<CustomerOrder[]> {
  if (!Number.isSafeInteger(offset) || offset < 0)
    throw new ApiError('INVALID_INPUT', 'Página inválida.');
  const rows = await getApiData<unknown>(
    offset ? `/api/orders?offset=${offset}` : '/api/orders',
    token,
    signal,
  );
  if (!Array.isArray(rows))
    throw new ApiError('INVALID_RESPONSE', 'O serviço retornou um histórico inválido.');
  return rows.map(readOrder);
}
