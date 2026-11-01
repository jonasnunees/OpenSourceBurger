/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  maskPhone,
  maskPostalCode,
  safeAuthRedirect,
  strongPassword,
  validBirthDate,
} from './auth-forms.ts';
import {
  captureRecoveryLink,
  clearRecoveryToken,
  readRecoveryToken,
} from '../services/recovery-link.ts';
import { lookupPostalCode } from '../services/postal-code-service.ts';
test('registration masks and legacy password requirements', () => {
  assert.equal(maskPhone('22999999999'), '(22) 99999-9999');
  assert.equal(maskPhone('2233334444'), '(22) 3333-4444');
  assert.equal(maskPostalCode('28940000'), '28940-000');
  assert.equal(strongPassword('Abcdef1!'), true);
  for (const value of ['abcdef1!', 'ABCDEF1!', 'Abcdefgh!', 'Abcdef12', 'Ab1!'])
    assert.equal(strongPassword(value), false);
  assert.equal(validBirthDate('2021-10-12', new Date('2026-10-12')), true);
  assert.equal(validBirthDate('2021-10-13', new Date('2026-10-12')), false);
  assert.equal(validBirthDate('2020-02-30'), false);
});
test('return route keeps query and rejects external routes and auth loops', () => {
  assert.equal(
    safeAuthRedirect('/editar-endereco?id=1&checkout=1'),
    '/editar-endereco?id=1&checkout=1',
  );
  for (const value of ['//example.com', '/\\example.com', '/login', 'https://example.com'])
    assert.equal(safeAuthRedirect(value), '/minha-conta');
});
test('recovery token from query or route is removed before rendering and retained only in memory', () => {
  for (const href of [
    'https://test.local/base.html?token=fixture#/redefinir-senha?redirect=%2Fmodalidade',
    'https://test.local/base.html#/redefinir-senha?token=fixture&redirect=%2Fmodalidade',
  ]) {
    let cleaned = '';
    captureRecoveryLink(
      { href } as Location,
      {
        replaceState: (_state: unknown, _title: string, url: URL) => {
          cleaned = url.toString();
        },
      } as unknown as History,
    );
    assert.equal(readRecoveryToken(), 'fixture');
    assert.equal(cleaned.includes('fixture'), false);
    assert.equal(cleaned.includes('redirect='), true);
    clearRecoveryToken();
    assert.equal(readRecoveryToken(), '');
  }
});
test('postal lookup handles success, absent CEP and connection failures', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          logradouro: 'Rua Teste',
          bairro: 'Centro',
          localidade: 'Cidade',
          uf: 'RJ',
        }),
      );
    assert.equal((await lookupPostalCode('28940-000')).street, 'Rua Teste');
    globalThis.fetch = async () => new Response(JSON.stringify({ erro: true }));
    await assert.rejects(lookupPostalCode('28940000'), /não encontrado/);
    globalThis.fetch = async () => {
      throw new TypeError('offline');
    };
    await assert.rejects(lookupPostalCode('28940000'));
    await assert.rejects(lookupPostalCode('123'), /inválido/);
  } finally {
    globalThis.fetch = original;
  }
});

test('legacy recovery credentials are scrubbed after compatibility forwarding', () => {
  for (const href of [
    'https://test.local/base.html#/redefinir-senha?access_token=synthetic&refresh_token=synthetic',
    'https://test.local/base.html?access_token=synthetic&refresh_token=synthetic',
    'https://test.local/base.html#access_token=synthetic&refresh_token=synthetic',
  ]) {
    let cleaned = '';
    captureRecoveryLink(
      { href } as Location,
      {
        replaceState: (_state: unknown, _title: string, url: URL) => {
          cleaned = url.toString();
        },
      } as unknown as History,
    );
    assert.equal(readRecoveryToken(), '');
    assert.equal(cleaned.includes('synthetic'), false);
    assert.equal(cleaned.includes('access_token'), false);
    assert.equal(cleaned.includes('refresh_token'), false);
    assert.equal(new URL(cleaned).hash, '#/redefinir-senha');
  }
});
