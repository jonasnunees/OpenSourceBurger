/**
 * Descreve os itens do carrinho, os descontos e os resultados dos cálculos de total.
 * Tipos são contratos verificados durante o desenvolvimento; não executam operações por si mesmos.
 */
import type { Money } from './money';
import type { ProductOption } from './product';

/** Os preços registram os valores da seleção; acompanhamentos são itens separados do carrinho. */
export interface CartItem {
  id: string;
  productId: string;
  name: string;
  basePrice: Money;
  quantity: number;
  selections: readonly ProductOption[];
  notes: string;
}

export interface Cart {
  items: readonly CartItem[];
  updatedAt: string;
}

export type Discount =
  { type: 'fixed'; amount: Money } | { type: 'percent'; percent: number; maxAmount?: Money };

export interface OrderTotals {
  itemCount: number;
  subtotal: Money;
  deliveryFee: Money;
  discount: Money;
  total: Money;
}
