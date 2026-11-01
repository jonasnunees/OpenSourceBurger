/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readCheckoutDraft,
  saveCheckoutDraft,
  readAddressDraft,
  saveAddressDraft,
  clearPurchaseDraft,
} from './purchase-draft-service.ts';

test('purchase drafts survive navigation and reload, including an incomplete address', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  });
  try {
    const checkout = {
      method: 'credit-card' as const,
      brand: 'Amex',
      change: '',
      notes: 'Sem gelo',
      coupon: 'PROMO',
      applied: { code: 'PROMO', subtotal: 2500, discount: 500 },
    };
    saveCheckoutDraft(checkout);
    assert.deepEqual(readCheckoutDraft(), checkout);
    const address = {
      id: '',
      recipient: '',
      postalCode: '123',
      street: 'Rua A',
      number: '',
      neighborhood: '',
      city: '',
      state: '',
    };
    saveAddressDraft(address);
    assert.deepEqual(readAddressDraft(), address);
    clearPurchaseDraft();
    assert.equal(readAddressDraft(), null);
    assert.equal(readCheckoutDraft().notes, '');
    values.set('osb-react-checkout-draft-v1', '{broken');
    assert.equal(readCheckoutDraft().method, 'at-store');
    values.set(
      'osb-react-checkout-draft-v1',
      JSON.stringify({ ...checkout, applied: { ...checkout.applied, discount: -5 } }),
    );
    assert.equal(readCheckoutDraft().applied, null);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'sessionStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});
