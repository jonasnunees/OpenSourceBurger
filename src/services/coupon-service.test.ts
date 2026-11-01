/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeCouponCode, validateCoupon, saveCoupon } from './coupon-service.ts';
import { readCheckoutDraft, saveCheckoutDraft } from './purchase-draft-service.ts';

test('cupons: normalização, API autenticada, falhas e remoção preservam o cliente', async () => {
  const originalFetch = globalThis.fetch;
  const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: new EventTarget() });
  try {
    assert.equal(normalizeCouponCode('  st ory\n10  '), 'STORY10');
    globalThis.fetch = async (url, options) => {
      assert.equal(url, '/api/coupons');
      assert.equal((options?.headers as Record<string, string>).Authorization, 'Bearer test');
      assert.deepEqual(JSON.parse(options?.body as string), { code: 'STORY10', subtotal: 4000 });
      return Response.json({ data: { discount: 400 } });
    };
    const applied = await validateCoupon(' st ory10 ', 4000, 'test');
    const customer = {
      ...readCheckoutDraft(),
      method: 'cash' as const,
      change: '50',
      notes: 'Sem gelo',
    };
    saveCheckoutDraft(customer);
    saveCoupon(applied);
    assert.deepEqual(readCheckoutDraft(), { ...customer, coupon: 'STORY10', applied });
    globalThis.fetch = async () =>
      Response.json({ error: { code: 'INVALID_INPUT' } }, { status: 400 });
    await assert.rejects(validateCoupon('STORY10', 4000, 'test'), /Cupom inválido/);
    assert.equal(readCheckoutDraft().applied?.code, 'STORY10');
    globalThis.fetch = async () => {
      throw new Error('Offline');
    };
    await assert.rejects(validateCoupon('STORY10', 4000, 'test'), /Não foi possível validar/);
    globalThis.fetch = async () => Response.json({ data: { discount: 5000 } });
    await assert.rejects(validateCoupon('STORY10', 4000, 'test'), /Não foi possível validar/);
    saveCoupon(null);
    assert.deepEqual(readCheckoutDraft(), customer);
  } finally {
    globalThis.fetch = originalFetch;
    if (storageDescriptor) Object.defineProperty(globalThis, 'sessionStorage', storageDescriptor);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
    if (windowDescriptor) Object.defineProperty(globalThis, 'window', windowDescriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
