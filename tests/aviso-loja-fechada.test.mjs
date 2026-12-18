import test from 'node:test';
import assert from 'node:assert/strict';
import { avisarLojaFechada, consultarSituacaoAtendimento } from '../src/scripts/aviso-loja-fechada.js';

test('checkout e modal compartilham a consulta em andamento e podem consultar novamente após falha', async t => {
  let consultas = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    consultas++;
    if (consultas === 1) return { ok: false };
    return { ok: true, json: async () => ({ aberta: false, aceitando: false }) };
  });
  const primeira = consultarSituacaoAtendimento();
  const simultanea = consultarSituacaoAtendimento();
  assert.equal(primeira, simultanea);
  await assert.rejects(primeira);
  assert.equal(consultas, 1);
  assert.deepEqual(await consultarSituacaoAtendimento(), { aberta: false, aceitando: false });
  assert.equal(consultas, 2);
});

test('aviso de loja fechada aguarda uma hora para reaparecer e permanece ausente com loja aberta', async t => {
  const originais = Object.fromEntries(['document', 'fetch', 'localStorage'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  t.after(() => { for (const [k, d] of Object.entries(originais)) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k]; });
  let aberta = false, modal, aberturas = 0;
  const definir = (k, value) => Object.defineProperty(globalThis, k, { configurable: true, value });
  let registro;
  definir('localStorage', { getItem() { return registro ?? null; }, setItem(k, v) { registro = v; } });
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
  assert.equal(aberturas, 1, 'não repete em outro documento dentro de uma hora');
  registro = String(Date.now() - 60 * 60 * 1000);
  await avisarLojaFechada();
  assert.equal(aberturas, 2, 'volta a aparecer após uma hora');
  registro = null;
  modal = null; aberta = true;
  await avisarLojaFechada();
  assert.equal(modal, null);
});
