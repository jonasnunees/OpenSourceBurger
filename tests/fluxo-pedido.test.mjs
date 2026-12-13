// Exercita a seleção entre catálogos sucessivos sem depender do banco real.
import test from "node:test";
import assert from "node:assert/strict";
import { carregarProdutos } from "../src/scripts/catalogo-remoto.js";
import { readSelection, saveSelection } from "../src/scripts/selecao-pedido.js";
import { prepareItem } from "../src/scripts/regras-cardapio.js";

const burger = { id: "novo-no-banco", name: "Burger", categoryId: "artesanais", price: 2500, available: true, optionGroups: [] };
const oferta = { ...burger, id: "promo_2", categoryId: "promotions", price: 3500 };

function usarArmazenamento(t, inicial = "[]") {
  const anterior = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  let value = inicial;
  const storage = { getItem: () => value, setItem: (_, dado) => { value = dado; } };
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: storage });
  t.after(() => anterior ? Object.defineProperty(globalThis, "sessionStorage", anterior) : delete globalThis.sessionStorage);
  return storage;
}

test("cardápio → promoções → carrinho preserva produto novo, observações e preço remoto", (t) => {
  usarArmazenamento(t);
  saveSelection([{ ...prepareItem(burger), quantity: 2, notes: "Sem cebola" }]);
  const selecao = readSelection([burger, oferta]);
  selecao.push({ ...prepareItem(oferta), quantity: 1 });
  saveSelection(selecao);
  const carrinho = readSelection([{ ...burger, price: 2700 }, oferta]);
  assert.equal(carrinho.length, 2);
  assert.equal(carrinho[0].notes, "Sem cebola");
  assert.equal(carrinho.reduce((total, item) => total + item.price * item.quantity, 0), 8900);
});

test("restauração exige catálogo explícito e descarta produtos agora indisponíveis", (t) => {
  usarArmazenamento(t);
  assert.throws(() => readSelection(), /catálogo/);
  assert.throws(() => prepareItem({ ...burger, available: false }), /indisponível/);
  saveSelection([{ ...prepareItem(burger), quantity: 1 }]);
  assert.deepEqual(readSelection([{ ...burger, available: false }]), []);
});

test("falha da API preserva seleção até uma nova tentativa bem-sucedida", async (t) => {
  const storage = usarArmazenamento(t);
  saveSelection([{ ...prepareItem(burger), quantity: 1, notes: "Bem passado" }]);
  const antes = storage.getItem();
  await assert.rejects(carregarProdutos(async () => new Response("", { status: 503 })));
  assert.equal(storage.getItem(), antes);
  const catalogo = await carregarProdutos(async () => Response.json({ dados: [{ ...burger, price: 3000 }] }));
  assert.equal(readSelection(catalogo)[0].price, 3000);
  assert.equal(readSelection(catalogo)[0].notes, "Bem passado");
});

test("JSON corrompido não quebra a restauração", (t) => {
  const storage = usarArmazenamento(t);
  saveSelection([]);
  storage.setItem("", "{inválido");
  assert.deepEqual(readSelection([burger]), []);
});

test("gravação bloqueada não restaura uma seleção antiga ainda legível", (t) => {
  const storage = usarArmazenamento(t);
  saveSelection([{ ...prepareItem(burger), quantity: 1 }]);
  storage.setItem = () => { throw new Error("Quota excedida"); };
  assert.equal(saveSelection([{ ...prepareItem(burger), quantity: 3 }]), false);
  assert.equal(readSelection([burger])[0].quantity, 3);
});

test("dados incompletos de grupos e opções são rejeitados antes da interface", async () => {
  for (const dado of [null, { ...burger, optionGroups: [null] }, { ...burger, optionGroups: [{ id: "x", name: "X", minSelections: 2, maxSelections: 1, options: [] }] }]) {
    await assert.rejects(carregarProdutos(async () => Response.json({ dados: [dado] })));
  }
});
