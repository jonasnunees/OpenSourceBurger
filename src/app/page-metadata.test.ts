/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { getPageMetadata } from './page-metadata.ts';

test('public storefront pages allow indexing and have specific descriptions', () => {
  for (const path of ['/', '/cardapio', '/promocoes', '/localizacao', '/area-de-entrega']) {
    const metadata = getPageMetadata(path);
    assert.equal(metadata.robots, 'index, follow');
    assert.ok(metadata.description.length > 40);
  }
});

test('account, order, recovery, demo and unknown pages stay out of search results', () => {
  for (const path of [
    '/meus-dados',
    '/pedido-confirmado',
    '/redefinir-senha',
    '/componentes',
    '/404',
  ]) {
    assert.equal(getPageMetadata(path).robots, 'noindex, follow');
  }
});
