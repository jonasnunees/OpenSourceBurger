import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCustomizedItem, toggleOption } from './product-customization.ts';
import { calculateItemTotal, calculateOrderTotals } from './cart-calculations.ts';
import { money } from './money.ts';
import type { Product } from '../types/product.ts';
import type { Customization } from './product-customization.ts';

const product: Product = {
  id: 'acai',
  name: 'Açaí',
  categoryId: 'gelados',
  description: '',
  available: true,
  price: money(1000),
  addOns: [
    { id: 'extra', name: 'Extra', price: money(250), available: true },
    { id: 'out', name: 'Esgotado', price: money(100), available: false },
  ],
  optionGroups: [
    {
      id: 'size',
      name: 'Tamanho',
      minSelections: 1,
      maxSelections: 1,
      replacesBasePrice: true,
      options: [{ id: 'large', name: 'Grande', price: money(2000) }],
    },
    {
      id: 'options',
      name: 'Ingredientes',
      minSelections: 0,
      maxSelections: 2,
      options: ['a', 'b', 'c', 'pure'].map((id) => ({
        id,
        name: id,
        price: money(0),
        exclusive: id === 'pure',
      })),
    },
  ],
};
const state: Customization = {
  groups: { size: ['large'] },
  addOns: ['extra'],
  quantity: 3,
  notes: ' Sem cebola ',
};

test('size replaces base, extras multiply by quantity, notes and choices survive', () => {
  const item = createCustomizedItem(product, state, 'one');
  assert.equal(item.basePrice, 2000);
  assert.equal(calculateItemTotal(item), 6750);
  assert.equal(item.notes, 'Sem cebola');
  assert.equal(item.selections[0]?.name, 'Grande');
  const other = createCustomizedItem(product, { ...state, addOns: [], quantity: 1 }, 'two');
  assert.equal(calculateOrderTotals([item, other]).subtotal, 8750);
  assert.notEqual(item.id, other.id);
});
test('mandatory, maximum, exclusive, unknown, duplicate and unavailable selections are rejected', () => {
  const invalidStates: Partial<Customization>[] = [
    { groups: {} },
    { groups: { size: ['large'], options: ['a', 'b', 'c'] } },
    { groups: { size: ['large'], options: ['pure', 'a'] } },
    { groups: { size: ['missing'] } },
    { groups: { size: ['large', 'large'] } },
    { addOns: ['out'] },
    { addOns: ['extra', 'extra'] },
    { quantity: 0 },
    { quantity: 1.5 },
    { quantity: 100 },
    { notes: 'x'.repeat(301) },
  ];
  for (const changes of invalidStates)
    assert.throws(() => createCustomizedItem(product, { ...state, ...changes }, 'test'));
  assert.throws(() => createCustomizedItem({ ...product, available: false }, state, 'test'));
});
test('exclusive replaces choices, can be removed and regular choices replace exclusive', () => {
  const group = product.optionGroups[1]!;
  assert.deepEqual(toggleOption(group, ['a', 'b'], 'pure'), ['pure']);
  assert.deepEqual(toggleOption(group, ['pure'], 'pure'), []);
  assert.deepEqual(toggleOption(group, ['pure'], 'a'), ['a']);
  assert.throws(() => toggleOption(group, ['a', 'b'], 'c'));
});
test('simple sandwich adds extras to base and permits plain products', () => {
  const sandwich = { ...product, optionGroups: [] };
  assert.equal(
    calculateItemTotal(createCustomizedItem(sandwich, { ...state, groups: {} }, 'burger')),
    3750,
  );
  assert.equal(
    calculateItemTotal(
      createCustomizedItem(sandwich, { ...state, groups: {}, addOns: [], quantity: 1 }, 'plain'),
    ),
    1000,
  );
});
