// Execute com node --test tests/regras-cardapio.test.mjs, sem instalar dependências.
import test from "node:test";
import assert from "node:assert/strict";
import { products } from "../src/config/produtos.js";
import { filterProducts, startingPrice, prepareItem } from "../src/scripts/regras-cardapio.js";

const acai = products.find((product) => product.id === "acai");

test("o menor tamanho disponível define o preço inicial", () => {
  assert.equal(startingPrice(acai), 600);
  assert.equal(prepareItem(acai, { size: ["tam-500ml"] }).price, 1500);
});

test("tamanho obrigatório e opções indisponíveis impedem a inclusão", () => {
  assert.throws(() => prepareItem(acai), /Tamanho/);
  assert.throws(() => prepareItem(acai, { size: ["inexistente"] }), /indisponível/);
  assert.throws(() => prepareItem(acai, { size: ["tam-500ml", "tam-500ml"] }), /inválidas/);
});

test("opções exclusivas e limite de complementos são respeitados", () => {
  assert.throws(() => prepareItem(acai, {
    size: ["tam-500ml"], extras: ["op-acai-puro", "op-granola"],
  }), /sozinha/);
  assert.throws(() => prepareItem(acai, {
    size: ["tam-500ml"], extras: ["op-amendoim", "op-granola", "op-jujuba", "op-pacoca"],
  }), /Opcionais/);
});

test("preço inválido não se transforma em produto gratuito", () => {
  const unavailable = { ...acai, optionGroups: [], price: null };
  assert.equal(startingPrice(unavailable), null);
  assert.throws(() => prepareItem(unavailable), /indisponível/);
});

test("busca encontra nomes e ingredientes sem diferenciar caixa ou acentos", () => {
  const catalog = [{ name: "Açaí", description: "Com paçoca" }];
  assert.equal(filterProducts(catalog, " ACAI ").length, 1);
  assert.equal(filterProducts(catalog, "PACOCA").length, 1);
  assert.equal(filterProducts(catalog, "pizza").length, 0);
});
