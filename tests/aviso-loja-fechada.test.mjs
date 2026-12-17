import test from 'node:test';
import assert from 'node:assert/strict';
import { avisarLojaFechada } from '../src/scripts/aviso-loja-fechada.js';

test('aviso de loja fechada reaparece ao recarregar e permanece ausente com loja aberta', async t => {
  const originais = Object.fromEntries(['document', 'fetch', 'sessionStorage'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  t.after(() => { for (const [k, d] of Object.entries(originais)) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k]; });
  let aberta = false, modal, aberturas = 0;
  const definir = (k, value) => Object.defineProperty(globalThis, k, { configurable: true, value });
  definir('sessionStorage', { getItem() { throw new Error('O aviso não depende do armazenamento diário'); } });
  definir('fetch', async () => ({ ok: true, json: async () => ({ aberta, aceitando: true }) }));
  definir('document', {
    activeElement: null,
    querySelector: s => s === '[data-loja-fechada]' ? modal : null,
    body: { append(el) { modal = el; } },
    createElement: () => ({ dataset: {}, setAttribute() {}, append() {}, addEventListener() {}, showModal() { aberturas++; } })
  });
  await avisarLojaFechada();
  assert.equal(aberturas, 1);
  await avisarLojaFechada();
  assert.equal(aberturas, 1, 'não duplica o modal na mesma página');
  modal = null; // Um recarregamento cria um documento novo.
  await avisarLojaFechada();
  assert.equal(aberturas, 2);
  modal = null; aberta = true;
  await avisarLojaFechada();
  assert.equal(modal, null);
});
