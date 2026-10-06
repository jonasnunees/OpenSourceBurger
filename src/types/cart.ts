import type { Money } from './money';
import type { ProductOption } from './product';

/** Prices are snapshots; companion products must be separate cart items. */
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
