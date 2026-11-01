/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  paymentError,
  submitCheckout,
  loadConfirmation,
  pendingCheckoutOrder,
} from './checkout-service.ts';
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

test('checkout preserves the exact order and idempotency key after an expired session', async () => {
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
  const keys: string[] = [];
  const tokens = ['expired-token', 'fresh-token'];
  globalThis.fetch = async (_url, init) => {
    keys.push(JSON.parse(String(init?.body)).requestKey);
    assert.equal(new Headers(init?.headers).get('Authorization'), `Bearer ${tokens.shift()}`);
    if (keys.length === 1)
      return Response.json(
        { error: { code: 'UNAUTHORIZED', message: 'Sua sessão expirou.' } },
        { status: 401 },
      );
    return Response.json({ data: { id: 'one', code: 'OSB-one', total_cents: 2500 } });
  };
  try {
    const order = { fulfillment: 'pickup', items: [{ productId: 'burger', quantity: 1 }] };
    const tokenProvider = async () => 'expired-token';
    await assert.rejects(submitCheckout(order, tokenProvider), {
      code: 'UNAUTHORIZED',
      status: 401,
    });
    const pending = JSON.parse(values.get('osb-react-checkout-request-v1') ?? 'null') as {
      payload: string;
      requestKey: string;
    };
    assert.equal(pending.payload, JSON.stringify(order));
    assert.deepEqual(pendingCheckoutOrder(), order);
    assert.equal((await submitCheckout(order, async () => 'fresh-token')).id, 'one');
    assert.equal(keys[0], keys[1]);
  } finally {
    globalThis.fetch = originalFetch;
    if (descriptor) Object.defineProperty(globalThis, 'sessionStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});

test('a rejected order can be corrected without retaining an uncertain submission', async () => {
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
  const keys: string[] = [];
  globalThis.fetch = async (_url, init) => {
    keys.push(JSON.parse(String(init?.body)).requestKey);
    if (keys.length === 1)
      return Response.json(
        { error: { code: 'INVALID_INPUT', message: 'Produto indisponível.' } },
        { status: 400 },
      );
    return Response.json({ data: { id: 'corrected', code: 'OSB-corrected', total_cents: 2500 } });
  };
  try {
    await assert.rejects(submitCheckout({ items: [{ productId: 'unavailable' }] }), /indisponível/);
    assert.equal(pendingCheckoutOrder(), null);
    assert.equal((await submitCheckout({ items: [{ productId: 'available' }] })).id, 'corrected');
    assert.notEqual(keys[0], keys[1]);
  } finally {
    globalThis.fetch = originalFetch;
    if (descriptor) Object.defineProperty(globalThis, 'sessionStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});
