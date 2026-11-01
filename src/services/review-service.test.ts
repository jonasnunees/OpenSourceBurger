/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { submitReview } from './review-service.ts';

test('reviews validate rating and comment before sending and require server confirmation', async () => {
  const original = globalThis.fetch;
  const calls: { body: unknown; authorization: string | null }[] = [];
  globalThis.fetch = async (_url, init) => {
    calls.push({
      body: JSON.parse(String(init?.body)),
      authorization: new Headers(init?.headers).get('Authorization'),
    });
    return Response.json({ data: { order_id: 'order-1', rating: 4 } });
  };
  try {
    for (const rating of [0, 6, 1.5, NaN])
      await assert.rejects(submitReview('token', 'order-1', rating, 'Bom'), {
        code: 'INVALID_INPUT',
      });
    await assert.rejects(submitReview('token', 'order-1', 4, 'a'.repeat(1001)), {
      code: 'INVALID_INPUT',
    });
    assert.equal(calls.length, 0);
    await submitReview('token', 'order-1', 4, '  Bom  ');
    assert.deepEqual(calls, [
      { body: { orderId: 'order-1', rating: 4, comment: 'Bom' }, authorization: 'Bearer token' },
    ]);
    globalThis.fetch = async () => Response.json({ data: {} });
    await assert.rejects(submitReview('token', 'order-1', 4, ''), { code: 'INVALID_RESPONSE' });
    globalThis.fetch = async () =>
      Response.json(
        { error: { code: 'CONFLICT', message: 'Esta operação já foi registrada.' } },
        { status: 409 },
      );
    await assert.rejects(submitReview('token', 'order-1', 4, ''), { code: 'CONFLICT' });
  } finally {
    globalThis.fetch = original;
  }
});
