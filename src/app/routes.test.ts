import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import test from 'node:test';
import { LEGACY_ROUTES, normalizeRoute, ROUTES } from './routes.ts';

test('every existing legacy document has an implemented destination', async () => {
  const files = (await readdir(new URL('../pages/', import.meta.url))).filter((file) =>
    file.endsWith('.html'),
  );
  for (const file of ['index.html', ...files]) {
    const route = normalizeRoute(file === 'index.html' ? '/index.html' : '/src/pages/' + file);
    assert.ok(
      ROUTES.some((item) => item.path === route),
      file,
    );
  }
  for (const target of Object.values(LEGACY_ROUTES))
    assert.ok(ROUTES.some((route) => route.path === target));
});

test('aliases preserve product, address, return and recovery parameters without cycles', () => {
  for (const [source, expected] of [
    ['#/meu-carrinho/', '/carrinho'],
    [
      '#/escolher-modalidade?redirect=finalizar-pedido.html',
      '/modalidade?redirect=%2Ffinalizar-pedido',
    ],
    ['/src/pages/personalizar.html?id=burger_1', '/personalizar?id=burger_1'],
    ['/src/pages/editar-endereco.html?id=abc&checkout=1', '/editar-endereco?id=abc&checkout=1'],
    [
      '/src/pages/login.html?redirect=%2Fsrc%2Fpages%2Feditar-endereco.html%3Fid%3Da%26checkout%3D1&senha=redefinida',
      '/login?redirect=%2Feditar-endereco%3Fid%3Da%26checkout%3D1&senha=redefinida',
    ],
    ['/redefinir-senha.html?token=synthetic', '/redefinir-senha?token=synthetic'],
    ['/login?redirect=login.html', '/login'],
    ['/login?redirect=%2Flogin%2F', '/login'],
    ['/login?redirect=https%3A%2F%2Fexample.com', '/login'],
    ['/nao-existe', '/nao-existe'],
    ['/constructor', '/constructor'],
  ]) {
    assert.equal(normalizeRoute(source), expected);
    assert.equal(normalizeRoute(expected), expected, 'canonical normalization is idempotent');
  }
});
