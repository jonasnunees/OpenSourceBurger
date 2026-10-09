import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearSession,
  isSessionExpired,
  login,
  readSession,
  recoverPassword,
  register,
  resetPassword,
  saveSession,
  sessionErrors,
} from './auth-service.ts';

test('auth session is restored and expires safely', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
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
    assert.deepEqual(readSession(), null);
    saveSession({
      token: 'token-1',
      userId: 'user-1',
      name: 'Ana',
      email: 'ana@example.com',
      expiresAt: Date.now() + 30000,
    });
    assert.deepEqual(readSession(), {
      token: 'token-1',
      userId: 'user-1',
      name: 'Ana',
      email: 'ana@example.com',
      expiresAt: readSession()?.expiresAt,
    });
    assert.equal(isSessionExpired(readSession()!), false);
    clearSession();
    assert.equal(readSession(), null);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});

test('login and registration validate input and persist a session', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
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
    assert.ok(sessionErrors({ email: 'ana@', password: '123' }).email);
    await assert.rejects(() => login({ email: 'ana@', password: 'senha123' }));
    const result = await login({ email: 'ana@example.com', password: 'Senha123!' });
    assert.equal(result.email, 'ana@example.com');
    assert.equal(readSession()?.email, 'ana@example.com');
    await assert.rejects(() => register({ name: 'A', email: 'a@b.com', password: '123' }));
    const created = await register({ name: 'Ana', email: 'ana2@example.com', password: 'Senha123!' });
    assert.equal(created.email, 'ana2@example.com');
  } finally {
    if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});

test('password recovery and reset produce the expected steps', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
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
    const request = await recoverPassword({ email: 'ana@example.com' });
    assert.equal(request.email, 'ana@example.com');
    assert.ok(request.redirectUrl.startsWith('http'));
    const reset = await resetPassword({
      token: 'reset-token',
      password: 'NovaSenha123!',
      confirmPassword: 'NovaSenha123!',
    });
    assert.equal(reset.ok, true);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});
