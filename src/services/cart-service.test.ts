import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addCartItem, readCart } from './cart-service.ts';
import { money } from '../utils/money.ts';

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
    storage.setItem = () => {
      throw new Error('Storage unavailable');
    };
    assert.throws(() => addCartItem(item), /Storage unavailable/);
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
