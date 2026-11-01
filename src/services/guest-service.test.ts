/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatGuestPhone,
  guestErrors,
  readGuest,
  saveGuest,
  saveGuestDraft,
} from './guest-service.ts';

test('guest identification requires a name and exactly 10 or 11 phone digits', () => {
  assert.ok(guestErrors({ name: '  Al ', phone: '11999' }).name);
  for (const phone of ['', '123456789', '123456789012'])
    assert.ok(guestErrors({ name: 'Ana', phone }).phone);
  for (const phone of ['(11) 3333-4444', '(11) 99999-8888'])
    assert.deepEqual(guestErrors({ name: ' Ana ', phone }), { name: '', phone: '' });
  assert.equal(formatGuestPhone('11999998888'), '(11) 99999-8888');
});

test('drafts survive navigation; invalid, malformed and unavailable storage is handled', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  try {
    saveGuestDraft({ name: 'A', phone: '11' });
    assert.deepEqual(readGuest(), { name: 'A', phone: '11' });
    assert.throws(() => saveGuest(readGuest()));
    saveGuest({ name: ' Ana ', phone: '(11) 99999-8888' });
    assert.deepEqual(readGuest(), { name: 'Ana', phone: '11999998888' });
    values.set('osb-react-guest-v1', '{');
    assert.deepEqual(readGuest(), { name: '', phone: '' });
    values.set('osb-react-guest-v1', '{"name":1,"phone":null}');
    assert.deepEqual(readGuest(), { name: '', phone: '' });
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      get() {
        throw new Error('blocked');
      },
    });
    assert.deepEqual(readGuest(), { name: '', phone: '' });
    assert.throws(() => saveGuest({ name: 'Ana', phone: '11999998888' }));
  } finally {
    if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});
