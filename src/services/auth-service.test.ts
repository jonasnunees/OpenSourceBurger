/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getSession,
  isSessionExpired,
  login,
  recoverPassword,
  register,
  resetPassword,
  sessionErrors,
  type AuthSession,
} from './auth-service.ts';

test('login forms validate email, password, name, and password confirmation', () => {
  assert.ok(sessionErrors({ email: 'ana@', password: '123' }).email);
  assert.ok(sessionErrors({ email: 'ana@example.com', password: '123' }).password);
  assert.ok(sessionErrors({ name: 'A', email: 'ana@example.com', password: 'senha123' }).name);
  assert.ok(
    sessionErrors({
      email: 'ana@example.com',
      password: 'senha123',
      confirmPassword: 'outra123',
    }).confirmPassword,
  );
  assert.deepEqual(sessionErrors({ email: 'ana@example.com', password: 'senha123' }), {
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
});

test('auth sessions expire without persisting the JWT in browser storage', () => {
  const active: AuthSession = {
    userId: 'user-1',
    name: 'Ana',
    email: 'ana@example.com',
    expiresAt: Date.now() + 30000,
  };
  const expired = { ...active, expiresAt: Date.now() - 1 };
  assert.equal(isSessionExpired(active), false);
  assert.equal(isSessionExpired(expired), true);
  assert.equal(isSessionExpired(null), true);
});

test('unconfigured Neon Auth never creates a fake customer session', async () => {
  assert.equal(await getSession(), null);
  await assert.rejects(login({ email: 'ana@', password: 'senha123' }), /e-mail válido/);
  await assert.rejects(login({ email: 'ana@example.com', password: 'senha123' }), {
    code: 'UNAVAILABLE',
  });
  await assert.rejects(register({ name: 'Ana', email: 'ana@example.com', password: 'senha123' }), {
    code: 'UNAVAILABLE',
  });
  await assert.rejects(recoverPassword({ email: 'ana@example.com' }), { code: 'UNAVAILABLE' });
  await assert.rejects(
    resetPassword({
      token: 'reset-token',
      password: 'SenhaNova123',
      confirmPassword: 'SenhaNova123',
    }),
    { code: 'UNAVAILABLE' },
  );
});
