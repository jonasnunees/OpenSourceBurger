import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paymentError, submitCheckout, loadConfirmation } from './checkout-service.ts';
import { money } from '../utils/money.ts';

test('checkout validates delivery payment, card brand and change', () => {
  assert.ok(paymentError({ method: 'at-store' }, 2500, true));
  assert.ok(paymentError({ method: 'credit-card', brand: '' }, 2500, true));
  assert.ok(paymentError({ method: 'cash', changeFor: money(2000) }, 2500, true));
  assert.equal(paymentError({ method: 'cash', changeFor: money(2500) }, 2500, true), '');
  assert.equal(paymentError({ method: 'pix' }, 2500, true), '');
});

test('lost responses reuse the request key and block changes until resolved', async () => {
  const originalFetch = globalThis.fetch;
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
  const requests: string[] = [];
  globalThis.fetch = async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)).requestKey);
    if (requests.length === 1) throw new Error('Lost response');
    return Response.json({ data: { id: 'one', code: 'OSB-one', total_cents: 2500 } });
  };
  try {
    const order = { fulfillment: 'pickup', items: [{ productId: 'burger', quantity: 1 }] };
    await assert.rejects(submitCheckout(order), /conexão/);
    await assert.rejects(submitCheckout({ ...order, notes: 'changed' }), /sem confirmação/);
    assert.equal((await submitCheckout(order)).id, 'one');
    const savedKey = values.get('osb-react-order-receipt-v1');
    assert.equal(savedKey, requests[0]);
    globalThis.fetch = async (url, init) => {
      assert.equal(url, '/api/order-confirmation');
      assert.equal(JSON.parse(String(init?.body)).requestKey, savedKey);
      return Response.json({ data: { id: 'one', code: 'OSB-one', total_cents: 2500 } });
    };
    assert.equal((await loadConfirmation())?.id, 'one');
    globalThis.fetch = async (_url, init) => {
      requests.push(JSON.parse(String(init?.body)).requestKey);
      return Response.json({ data: { id: 'one', code: 'OSB-one', total_cents: 2500 } });
    };
    assert.equal(requests[0], requests[1]);
    await submitCheckout(order);
    assert.notEqual(requests[1], requests[2]);
  } finally {
    globalThis.fetch = originalFetch;
    if (descriptor) Object.defineProperty(globalThis, 'sessionStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});
