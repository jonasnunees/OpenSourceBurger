/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calculateDiscount,
  calculateItemTotal,
  calculateOrderTotals,
} from './cart-calculations.ts';
import { formatCurrency } from './format-currency.ts';
import { formatDate } from './format-date.ts';
import { formatPhone } from './format-phone.ts';
import { money, moneyFromReais } from './money.ts';
import type { CartItem } from '../types/cart.ts';

const item: CartItem = {
  id: 'burger-cheese',
  productId: 'burger',
  name: 'Burger',
  basePrice: money(1990),
  quantity: 2,
  selections: [{ id: 'cheese', name: 'Queijo', price: money(250) }],
  notes: '',
};

test('customization, quantity, companions and checkout share the same totals', () => {
  const companion = {
    ...item,
    id: 'drink',
    productId: 'drink',
    basePrice: money(500),
    quantity: 1,
    selections: [],
  };
  assert.equal(calculateItemTotal(item), 4480);
  assert.deepEqual(
    calculateOrderTotals([item, companion], money(700), { type: 'percent', percent: 10 }),
    {
      itemCount: 3,
      subtotal: 4980,
      deliveryFee: 700,
      discount: 498,
      total: 5182,
    },
  );
  assert.equal(item.quantity, 2);
});

test('discount caps, rounding, empty carts and zero prices', () => {
  assert.equal(calculateDiscount(money(101), { type: 'percent', percent: 50 }), 51);
  assert.equal(
    calculateDiscount(money(1000), { type: 'percent', percent: 50, maxAmount: money(200) }),
    200,
  );
  assert.equal(calculateDiscount(money(1000), { type: 'fixed', amount: money(2000) }), 1000);
  assert.equal(
    calculateDiscount(money(1000), { type: 'percent', percent: 50, maxAmount: money(0) }),
    0,
  );
  assert.equal(calculateOrderTotals([]).total, 0);
  assert.equal(calculateOrderTotals([{ ...item, basePrice: money(0), selections: [] }]).total, 0);
  assert.equal(
    calculateOrderTotals([item], money(500), { type: 'fixed', amount: money(99999) }).total,
    500,
  );
});

test('rejects invalid money, quantities, percentages and arithmetic overflow', () => {
  for (const value of [-1, NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => money(value), RangeError);
  }
  for (const quantity of [0, -1, 1.5, NaN]) {
    assert.throws(() => calculateItemTotal({ ...item, quantity }), RangeError);
  }
  assert.throws(
    () => calculateItemTotal({ ...item, basePrice: money(Number.MAX_SAFE_INTEGER) }),
    RangeError,
  );
  assert.throws(() => calculateDiscount(money(100), { type: 'percent', percent: 101 }), RangeError);
  assert.throws(() => moneyFromReais(-1), RangeError);
  assert.equal(moneyFromReais(1.005), 101);
  assert.equal(moneyFromReais(0.1 + 0.2), 30);
});

test('Brazilian formatting preserves calendar dates and DDD 55', () => {
  assert.equal(formatCurrency(money(123456)).replace(/\s/g, ' '), 'R$ 1.234,56');
  assert.equal(formatDate('2026-10-06'), '06/10/2026');
  assert.equal(formatDate('2026-10-06T01:00:00Z'), '05/10/2026');
  assert.throws(() => formatDate('2026-02-30'), RangeError);
  assert.throws(() => formatDate('invalid'), RangeError);
  assert.equal(formatPhone('55981104103'), '(55) 98110-4103');
  assert.equal(formatPhone('+55 22 98110-4103'), '(22) 98110-4103');
  assert.equal(formatPhone('2234567890'), '(22) 3456-7890');
  assert.equal(formatPhone('123'), '123');
});
