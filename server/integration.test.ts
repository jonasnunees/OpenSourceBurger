/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import addresses from '../api/addresses.ts';
import account from '../api/account.ts';
import orders from '../api/orders.ts';
import products from '../api/products.ts';
import { databaseUrl } from './env.ts';
import { handleGet, readBody } from './http.ts';
import { ApiError } from '../src/types/api.ts';
import { getApiData } from '../src/services/api-client.ts';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { requireUser } from './auth.ts';
import checkout from '../api/checkout.ts';

test('áreas privadas rejeitam visitantes antes de consultar o banco', async () => {
  for (const [route, path] of [
    [account, '/api/account'],
    [addresses, '/api/addresses'],
    [orders, '/api/orders'],
  ] as const) {
    const response = await route.fetch(new Request(`https://app.test${path}?userId=other`));
    assert.equal(response.status, 401);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  for (const method of ['POST', 'DELETE']) {
    const response = await addresses.fetch(
      new Request('https://app.test/api/addresses', { method }),
    );
    assert.equal(response.status, 401);
  }
  const response = await account.fetch(
    new Request('https://app.test/api/account?userId=other', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Other Customer', phone: null, marketing: false }),
    }),
  );
  assert.equal(response.status, 401);
});

test('escritas rejeitam JSON inválido e corpos grandes antes de acessar banco', async () => {
  for (const body of ['[]', 'null', '{broken']) {
    const response = await checkout.fetch(
      new Request('https://app.test/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      }),
    );
    assert.equal(response.status, 400);
  }
  await assert.rejects(
    readBody(
      new Request('https://app.test/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: 'x'.repeat(65537),
      }),
    ),
    { status: 413 },
  );
});

test('falhas de validação, duplicação e ausência retornam status consistente', async () => {
  for (const [code, status] of [
    ['22023', 400],
    ['23505', 409],
    ['P0002', 404],
  ] as const) {
    const response = await handleGet(new Request('https://app.test'), async () => {
      throw Object.assign(new Error('Dados privados do driver'), { code });
    });
    assert.equal(response.status, status);
    assert.doesNotMatch(await response.text(), /Dados privados/);
  }
});

test('métodos de escrita não são aceitos', async () => {
  const response = await products.fetch(
    new Request('https://app.test/api/products', { method: 'POST' }),
  );
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET');
});

test('falhas do driver não expõem detalhes ou credenciais', async () => {
  const response = await handleGet(new Request('https://app.test/api/products'), async () => {
    throw new Error('postgresql://owner:secret@host/private-customer');
  });
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /secret|postgresql|private-customer/);
});

test('conexão da aplicação rejeita proprietário e TLS ausente', () => {
  const previous = process.env.DATABASE_URL;
  try {
    for (const value of [
      'postgresql://neondb_owner:secret@branch.neon.tech/db?sslmode=require',
      'postgresql://osb_api:secret@branch.neon.tech/db',
    ]) {
      process.env.DATABASE_URL = value;
      assert.throws(() => databaseUrl(), ApiError);
    }
    process.env.DATABASE_URL = 'postgresql://osb_api:secret@branch.neon.tech/db?sslmode=require';
    assert.equal(databaseUrl(), process.env.DATABASE_URL);
  } finally {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  }
});

test('cliente preserva erro de autorização e identificação da falha', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () =>
      Response.json(
        {
          error: {
            code: 'UNAUTHORIZED',
            message: 'Entre novamente.',
            requestId: 'test-id',
          },
        },
        { status: 401 },
      );
    await assert.rejects(getApiData('/api/account'), (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.code, 'UNAUTHORIZED');
      assert.equal(error.requestId, 'test-id');
      return true;
    });
    globalThis.fetch = async () => new Response('<html>Erro</html>');
    await assert.rejects(getApiData('/api/products'), { code: 'INVALID_RESPONSE' });
    globalThis.fetch = async () => Response.json(null, { status: 503 });
    await assert.rejects(getApiData('/api/products'), { code: 'UNAVAILABLE' });
    globalThis.fetch = async () => {
      throw new TypeError('network');
    };
    await assert.rejects(getApiData('/api/products'), { code: 'NETWORK_ERROR' });
  } finally {
    globalThis.fetch = original;
  }
});

test('JWT: assinatura, expiração, emissor e audiência são conferidos', async () => {
  const names = ['AUTH_ISSUER', 'AUTH_AUDIENCE', 'AUTH_JWKS_URL'];
  const previous = names.map((name) => process.env[name]);
  const original = globalThis.fetch;
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const other = await generateKeyPair('ES256');
  try {
    process.env.AUTH_ISSUER = 'https://auth.test';
    process.env.AUTH_AUDIENCE = 'osb';
    process.env.AUTH_JWKS_URL = 'https://auth.test/.well-known/jwks.json';
    globalThis.fetch = async () =>
      Response.json({ keys: [{ ...(await exportJWK(publicKey)), kid: 'test', alg: 'ES256' }] });
    const issue = (
      issuer = 'https://auth.test',
      audience = 'osb',
      expires = '5m',
      key = privateKey,
    ) =>
      new SignJWT({})
        .setProtectedHeader({ alg: 'ES256', kid: 'test' })
        .setSubject('alice')
        .setIssuedAt()
        .setIssuer(issuer)
        .setAudience(audience)
        .setExpirationTime(expires)
        .sign(key);
    const request = (token: string) =>
      new Request('https://app.test/api/account?userId=bob', {
        headers: { Authorization: `Bearer ${token}` },
      });
    assert.equal(await requireUser(request(await issue())), 'alice');
    for (const token of [
      await issue('https://attacker.test'),
      await issue('https://auth.test', 'other-app'),
      await issue('https://auth.test', 'osb', '-1s'),
      await issue('https://auth.test', 'osb', '5m', other.privateKey),
      'invalid-token',
    ]) {
      await assert.rejects(requireUser(request(token)), { code: 'UNAUTHORIZED' });
    }
  } finally {
    globalThis.fetch = original;
    names.forEach((name, index) => {
      if (previous[index] === undefined) delete process.env[name];
      else process.env[name] = previous[index];
    });
  }
});
