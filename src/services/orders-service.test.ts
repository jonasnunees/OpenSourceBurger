/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { getOrders } from './orders-service.ts';

test('history reads the authenticated customer orders and validates their details', async () => {
  const originalFetch = globalThis.fetch;
  let requestedToken = '';
  globalThis.fetch = async (path, init) => {
    assert.equal(path, '/api/orders');
    requestedToken = new Headers(init?.headers).get('Authorization') ?? '';
    return Response.json({
      data: [
        {
          id: 'order-1',
          code: 'OSB-TEST',
          status: 'pending',
          fulfillment: 'delivery',
          payment: { method: 'pix' },
          address: {
            id: 'address-1',
            recipient: 'Ana Silva',
            postalCode: '28940000',
            street: 'Rua Teste',
            number: '10',
            neighborhood: 'Centro',
            city: 'São Pedro da Aldeia',
            state: 'RJ',
          },
          createdAt: '2026-10-08T12:00:00.000Z',
          data: {
            items: [
              {
                name: 'Burger',
                quantity: 2,
                unitPrice: 2000,
                selections: [{ name: 'Queijo' }],
                notes: 'Sem cebola',
              },
            ],
            totals: { subtotal: 4000, deliveryFee: 500, discount: 0, total: 4500 },
          },
        },
      ],
    });
  };
  try {
    const orders = await getOrders(async () => 'valid-jwt');
    assert.equal(requestedToken, 'Bearer valid-jwt');
    assert.equal(orders.length, 1);
    assert.equal(orders[0].code, 'OSB-TEST');
    assert.equal(orders[0].status, 'pending');
    assert.equal(orders[0].address?.id, 'address-1');
    assert.equal(orders[0].items[0].selections[0].name, 'Queijo');
    assert.equal(orders[0].total, 4500);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('history preserves an empty list and rejects malformed service data', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ data: [] });
  try {
    assert.deepEqual(await getOrders('valid-jwt'), []);
    globalThis.fetch = async () => Response.json({ data: [{ id: 'broken' }] });
    await assert.rejects(getOrders('valid-jwt'), { code: 'INVALID_RESPONSE' });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('history requests the next page and rejects invalid offsets before making a request', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (path) => {
    calls++;
    assert.equal(path, '/api/orders?offset=50');
    return Response.json({ data: [] });
  };
  try {
    assert.deepEqual(await getOrders('valid-jwt', undefined, 50), []);
    for (const offset of [-1, 0.5, Number.MAX_SAFE_INTEGER + 1])
      await assert.rejects(getOrders('valid-jwt', undefined, offset), { code: 'INVALID_INPUT' });
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
