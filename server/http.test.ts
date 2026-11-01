/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { handleRequest, readBody } from './http.ts';
import { ApiError } from '../src/types/api.ts';

test('JSON parsing accepts exact media types with parameters and rejects misleading prefixes', async () => {
  for (const type of ['application/json', 'Application/JSON; charset=utf-8']) {
    assert.deepEqual(
      await readBody(
        new Request('https://test/api', {
          method: 'POST',
          headers: { 'Content-Type': type },
          body: '{"name":"Cliente"}',
        }),
      ),
      { name: 'Cliente' },
    );
  }
  for (const type of ['application/jsonp', 'application/json-invalid', 'text/plain']) {
    await assert.rejects(
      readBody(
        new Request('https://test/api', {
          method: 'POST',
          headers: { 'Content-Type': type },
          body: '{}',
        }),
      ),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    );
  }
});

test('JSON parsing rejects non-objects, malformed data and oversized streams', async () => {
  for (const body of ['null', '[]', 'true', '{', '"text"', ' '.repeat(65537)]) {
    await assert.rejects(
      readBody(
        new Request('https://test/api', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        }),
      ),
      (error: unknown) =>
        error instanceof ApiError && error.status === (body.length > 65536 ? 413 : 400),
    );
  }
});

test('API success, rejected method and failure all prevent caching and MIME sniffing', async () => {
  for (const method of ['GET', 'DELETE']) {
    const response = await handleRequest(
      new Request('https://test/api', { method }),
      ['GET'],
      async () => ({ ok: true }),
    );
    assert.equal(response.status, method === 'GET' ? 200 : 405);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.ok(response.headers.get('X-Request-Id'));
    if (method === 'DELETE') assert.equal(response.headers.get('Allow'), 'GET');
  }
  const response = await handleRequest(new Request('https://test/api'), ['GET'], async () => {
    throw new Error('secret database connection');
  });
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.ok(!(await response.text()).includes('secret'));
});
