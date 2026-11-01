/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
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

// Cenários do cardápio real, incluindo todos os sanduíches e as três variações de gelados.
import { readFile } from 'node:fs/promises';
import { customizationDetails } from '../services/customization-details.ts';
import { restoreCustomization } from './product-customization.ts';
const seed = JSON.parse(
  await readFile(new URL('../../database/seed.json', import.meta.url), 'utf8'),
) as { products: Product[] };
const catalog = seed.products.map((entry) => ({
  ...customizationDetails[entry.id],
  ...entry,
  available: true,
}));

test('real frozen catalog keeps size prices, three extras, two toppings and flavor limits', () => {
  for (const id of ['acai', 'acai-sorvete', 'so-sorvete']) {
    const frozen = catalog.find((entry) => entry.id === id)!;
    for (const size of frozen.optionGroups.find((group) => group.id === 'size')!.options) {
      const choices: Customization = {
        groups: { size: [size.id] },
        addOns: [],
        notes: '',
        quantity: 2,
      };
      const extras = frozen.optionGroups.find((group) => group.id === 'extras')!;
      choices.groups.extras = extras.options
        .filter((option) => !option.exclusive)
        .slice(0, 3)
        .map((option) => option.id);
      const toppings = frozen.optionGroups.find((group) => group.id === 'toppings')!;
      choices.groups.toppings = toppings.options
        .filter((option) => !option.exclusive)
        .slice(0, 2)
        .map((option) => option.id);
      const flavors = frozen.optionGroups.find((group) => group.id === 'ice-cream');
      if (flavors) {
        choices.groups[flavors.id] = flavors.options
          .slice(0, flavors.maxSelections)
          .map((option) => option.id);
        assert.throws(() =>
          createCustomizedItem(
            frozen,
            {
              ...choices,
              groups: {
                ...choices.groups,
                [flavors.id]: flavors.options
                  .slice(0, flavors.maxSelections + 1)
                  .map((option) => option.id),
              },
            },
            'bad',
          ),
        );
      }
      const item = createCustomizedItem(frozen, choices, 'frozen');
      assert.equal(calculateItemTotal(item), size.price * 2);
      assert.deepEqual(restoreCustomization(frozen, item), choices);
      assert.throws(() =>
        toggleOption(
          extras,
          choices.groups.extras,
          extras.options.find(
            (option) => !option.exclusive && !choices.groups.extras.includes(option.id),
          )!.id,
        ),
      );
      assert.throws(() =>
        toggleOption(
          toppings,
          choices.groups.toppings,
          toppings.options.find(
            (option) => !option.exclusive && !choices.groups.toppings.includes(option.id),
          )!.id,
        ),
      );
      for (const group of [extras, toppings]) {
        const exclusive = group.options.find((option) => option.exclusive)!;
        assert.deepEqual(toggleOption(group, choices.groups[group.id], exclusive.id), [
          exclusive.id,
        ]);
      }
    }
  }
});

test('real sandwiches restore variants and companions remain independent of main quantity', () => {
  for (const burger of catalog.filter((entry) => entry.ingredients?.length)) {
    assert.equal(burger.quickNotes?.length, 4);
    const choices: Customization = {
      groups: {},
      addOns: [burger.addOns[0].id],
      notes: 'Carne bem passada; Sem cebola',
      quantity: 3,
    };
    const item = createCustomizedItem(burger, choices, 'burger');
    assert.deepEqual(restoreCustomization(burger, item), choices);
    const drink = catalog.find(
      (entry) => entry.id === burger.companionIds?.find((id) => id === 'coca-lata'),
    )!;
    const companion = createCustomizedItem(
      drink,
      { groups: {}, addOns: [], notes: '', quantity: 2 },
      'drink',
    );
    assert.equal(
      calculateOrderTotals([item, companion]).total,
      (burger.price + burger.addOns[0].price) * 3 + drink.price * 2,
    );
    assert.throws(
      () =>
        restoreCustomization(burger, {
          ...item,
          selections: [...item.selections, { id: 'removed', name: 'Antiga', price: money(0) }],
        }),
      /não está mais/,
    );
  }
});
