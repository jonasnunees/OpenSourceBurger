/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addCartItem,
  readCart,
  removeCartItem,
  updateCartItem,
  replaceCartItem,
  saveCustomization,
} from './cart-service.ts';
import { money } from '../utils/money.ts';
import { calculateOrderTotals } from '../utils/cart-calculations.ts';

test('cart persists separate customizations and reports storage failures', () => {
  let saved: string | null = null;
  const storage = {
    getItem: () => saved,
    setItem: (_key: string, value: string) => {
      saved = value;
    },
  };
  const events = new EventTarget();
  let updates = 0;
  events.addEventListener('osb-cart-change', () => updates++);
  const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: events });
  try {
    assert.equal(readCart().items.length, 0);
    const item = {
      id: 'one',
      productId: 'burger',
      name: 'Burger',
      basePrice: money(1500),
      quantity: 2,
      selections: [{ id: 'cheese', name: 'Queijo', price: money(200) }],
      notes: 'Sem cebola',
    };
    addCartItem(item);
    addCartItem({ ...item, id: 'two', selections: [], notes: '' });
    assert.deepEqual(readCart().items, [item, { ...item, id: 'two', selections: [], notes: '' }]);
    assert.equal(updates, 2);
    assert.equal(calculateOrderTotals(readCart().items).total, 6400);
    const variantSnapshot = readCart().items[1];
    const companion = {
      ...item,
      id: 'drink',
      productId: 'coca-lata',
      quantity: 1,
      selections: [],
      notes: '',
      basePrice: money(600),
    };
    saveCustomization({ ...item, quantity: 3 }, [companion], true);
    assert.deepEqual(readCart().items[1], variantSnapshot);
    assert.equal(readCart().items[2]?.quantity, 1);
    const atomicSnapshot = saved;
    assert.throws(() => saveCustomization(item, [companion], true));
    assert.equal(saved, atomicSnapshot);
    removeCartItem('drink');
    updateCartItem('one', { quantity: 3, notes: ' Sem sal ' });
    assert.equal(readCart().items[0]?.notes, 'Sem sal');
    assert.equal(readCart().items[1]?.quantity, 2);
    assert.equal(calculateOrderTotals(readCart().items).total, 8100);
    replaceCartItem({ ...readCart().items[0]!, selections: [] });
    assert.equal(calculateOrderTotals(readCart().items).total, 7500);
    assert.equal(readCart().items[1]?.id, 'two');
    assert.throws(() => replaceCartItem({ ...item, productId: 'other' }));
    replaceCartItem({ ...item, quantity: 3, notes: 'Sem sal' });
    for (const quantity of [0, -1, 1.5, 100, NaN, Infinity]) {
      assert.throws(() => updateCartItem('one', { quantity, notes: '' }));
    }
    assert.throws(() => addCartItem(item), /inválido/);
    assert.throws(() => updateCartItem('missing', { quantity: 1, notes: '' }));
    assert.throws(() => removeCartItem('missing'));
    assert.throws(() => updateCartItem('one', { quantity: 1, notes: 'x'.repeat(301) }));
    assert.equal(readCart().items[0]?.quantity, 3);
    removeCartItem('one');
    assert.equal(readCart().items[0]?.id, 'two');
    assert.equal(calculateOrderTotals(readCart().items).total, 3000);
    addCartItem(item);
    storage.setItem = () => {
      throw new Error('Storage unavailable');
    };
    assert.throws(() => addCartItem({ ...item, id: 'three' }), /Storage unavailable/);
    assert.throws(() => replaceCartItem({ ...item, selections: [] }), /Storage unavailable/);
    assert.throws(() => removeCartItem('one'), /Storage unavailable/);
    assert.throws(() => updateCartItem('one', { quantity: 1, notes: '' }), /Storage unavailable/);
    assert.equal(readCart().items.length, 2);
    const snapshot = saved;
    for (const invalid of [
      null,
      [],
      {},
      { items: [], updatedAt: 'invalid' },
      { version: 2, items: [item], updatedAt: new Date().toISOString() },
      ...[
        { quantity: 100 },
        { quantity: '2' },
        { basePrice: -1 },
        { basePrice: 1.5 },
        { selections: [null] },
        { selections: [{ id: 'x', name: 'X', price: '200' }] },
        { notes: null },
        { name: null },
        { id: '' },
        { basePrice: Number.MAX_SAFE_INTEGER },
      ].map((changes) => ({
        items: [{ ...item, ...changes }],
        updatedAt: new Date().toISOString(),
      })),
      { items: [item, item], updatedAt: new Date().toISOString() },
    ]) {
      saved = JSON.stringify(invalid);
      assert.equal(readCart().items.length, 0);
    }
    saved = snapshot;
    assert.equal(readCart().items.length, 2);
    saved = 'invalid json';
    assert.equal(readCart().items.length, 0);
  } finally {
    if (storageDescriptor) Object.defineProperty(globalThis, 'localStorage', storageDescriptor);
    else Reflect.deleteProperty(globalThis, 'localStorage');
    if (windowDescriptor) Object.defineProperty(globalThis, 'window', windowDescriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
