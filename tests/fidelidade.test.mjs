import test from "node:test";
import assert from "node:assert/strict";
import { calculateLoyaltyPoints, calculateRewardPoints, priceRewards, filterRewards } from "../src/scripts/regras-de-fidelidade.js";

test("acúmulo respeita todos os limites de arredondamento aprovados", () => {
  for (const [centavos, pontos] of [[0, 0], [150, 0], [151, 1], [200, 1], [250, 1], [350, 1], [351, 2], [5000, 25]]) {
    assert.equal(calculateLoyaltyPoints(centavos), pontos);
  }
  for (const valor of [-1, 1.5, NaN, Infinity]) assert.throws(() => calculateLoyaltyPoints(valor), RangeError);
});

test("resgate acompanha o preço e arredonda para cima em múltiplos de cinco", () => {
  assert.equal(calculateRewardPoints(1000), 100);
  assert.equal(calculateRewardPoints(1001), 105);
  for (const valor of [null, 0, -1, NaN]) assert.equal(calculateRewardPoints(valor), null);
  assert.throws(() => calculateRewardPoints(1000, { earningUnitCents: 200, returnBasisPoints: 10001, pointsStep: 5 }), RangeError);
  const definition = [{ id: "r", productIds: ["a", "b"], quantity: 2 }];
  assert.equal(priceRewards(definition, [{ id: "a", price: 1000 }, { id: "b", price: 1500 }])[0].requiredPoints, 300);
  assert.equal(priceRewards(definition, [{ id: "a", price: 1000 }])[0].available, false);
  assert.equal(priceRewards([{ productIds: ["a"], quantity: 1 }], [{ id: "a", price: 1000, available: false }])[0].available, false);
});

test("busca abrange prêmios além do quadragésimo sem diferenciar acentos", () => {
  const rewards = Array.from({ length: 45 }, (_, index) => ({ name: index === 44 ? "Açaí especial" : `Prêmio ${index}` }));
  assert.deepEqual(filterRewards(rewards, " ACAI "), [rewards[44]]);
});

import { proximoLote } from "../src/scripts/paginacao.js";
test("lotes de dez continuam após quarenta itens e terminam no último resultado", () => {
 const itens = Array.from({ length: 45 }, (_, id) => id);
 let exibidos = 0;
 const resultado = [];
 for (const quantidade of [10, 10, 10, 10, 5]) {
   const pagina = proximoLote(itens, exibidos, 10);
   assert.equal(pagina.lote.length, quantidade);
   resultado.push(...pagina.lote);
   exibidos = pagina.totalExibido;
   assert.equal(pagina.terminou, exibidos === 45);
 }
 assert.deepEqual(resultado, itens);
 assert.equal(proximoLote([], 0, 10).terminou, true);
 assert.throws(() => proximoLote(itens, 0, 0), RangeError);
});
