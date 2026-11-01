/**
 * Calcula preços, quantidades, descontos e totais do carrinho.
 * Os valores são tratados em centavos: 1250 representa R$ 12,50.
 */
import type { CartItem, Discount, OrderTotals } from '../types/cart';
import type { Money } from '../types/money';
import type { ProductOption } from '../types/product';
import { money } from './money.ts';

// Rejeita quantidades fracionadas, inseguras ou menores que uma unidade.
export function validateQuantity(quantity: number): number {
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new RangeError('Quantity must be a positive safe integer');
  }
  return quantity;
}

/** Quem chama esta função já ajusta o preço-base pelo tamanho; as opções são somadas a esse preço. */
export function calculateUnitPrice(basePrice: Money, selections: readonly ProductOption[]): Money {
  return money(
    selections.reduce((sum, option) => money(sum + money(option.price)), money(basePrice)),
  );
}

// Multiplica o preço de uma unidade personalizada pela quantidade do item.
export function calculateItemTotal(item: CartItem): Money {
  return money(
    calculateUnitPrice(item.basePrice, item.selections) * validateQuantity(item.quantity),
  );
}

/** O desconto incide apenas sobre os produtos, sem incluir a entrega. Arredonda uma vez para centavos. */
export function calculateDiscount(subtotal: Money, discount?: Discount): Money {
  money(subtotal);
  if (!discount) return money(0);
  if (discount.type === 'fixed') return money(Math.min(subtotal, money(discount.amount)));
  if (!Number.isFinite(discount.percent) || discount.percent < 0 || discount.percent > 100) {
    throw new RangeError('Percentage must be between 0 and 100');
  }
  const amount = Math.round((subtotal * discount.percent) / 100);
  return money(
    Math.min(
      subtotal,
      amount,
      discount.maxAmount === undefined ? subtotal : money(discount.maxAmount),
    ),
  );
}

// Soma os itens, calcula o desconto sobre os produtos e acrescenta a taxa de entrega ao resultado.
export function calculateOrderTotals(
  items: readonly CartItem[],
  deliveryFee: Money = money(0),
  discount?: Discount,
): OrderTotals {
  let itemCount = 0;
  let subtotal = money(0);
  for (const item of items) {
    itemCount += validateQuantity(item.quantity);
    if (!Number.isSafeInteger(itemCount)) throw new RangeError('Item count overflow');
    subtotal = money(subtotal + calculateItemTotal(item));
  }
  const discountAmount = calculateDiscount(subtotal, discount);
  return {
    itemCount,
    subtotal,
    deliveryFee: money(deliveryFee),
    discount: discountAmount,
    total: money(subtotal - discountAmount + deliveryFee),
  };
}
