/**
 * Descreve pedidos, modalidades de atendimento, formas de pagamento e estados do preparo.
 * Tipos são contratos verificados durante o desenvolvimento; não executam operações por si mesmos.
 */
import type { Address } from './address';
import type { CartItem, OrderTotals } from './cart';
import type { Money } from './money';

export type Fulfillment =
  { type: 'pickup' } | { type: 'local' } | { type: 'delivery'; address: Address };

export type Payment =
  | { method: 'cash'; changeFor?: Money }
  | { method: 'pix' }
  | { method: 'credit-card' | 'debit-card'; brand: string }
  | { method: 'at-store' };

export type OrderStatus = 'pending' | 'preparing' | 'out-for-delivery' | 'completed' | 'cancelled';

export interface Order {
  id: string;
  number: string;
  createdAt: string;
  status: OrderStatus;
  customer: { name: string; phone: string; userId?: string };
  items: readonly CartItem[];
  fulfillment: Fulfillment;
  payment: Payment;
  totals: OrderTotals;
  couponCode?: string;
}
