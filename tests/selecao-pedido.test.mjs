// Verifica a restauração compartilhada, incluindo observações e preços atualizados.
import test from "node:test";
import assert from "node:assert/strict";
import { readSelection, saveSelection } from "../src/scripts/selecao-pedido.js";

const product = { id: "teste", name: "Burger", price: 2000, optionGroups: [] };

test("recalcula preços e agrupa somente itens com as mesmas observações", () => {
  const saved = [
    { productId: "teste", selections: {}, quantity: 1, price: 1, notes: " Cortar ao meio " },
    { productId: "teste", selections: {}, quantity: 2, price: 1, notes: "Cortar ao meio" },
    { productId: "teste", selections: {}, quantity: 1, price: 1 },
  ];
  saveSelection(saved);
  const restored = readSelection([product]);
  assert.equal(restored.length, 2);
  assert.equal(restored[0].quantity, 3);
  assert.equal(restored[0].notes, "Cortar ao meio");
  assert.equal(restored[0].price, 2000);
  assert.equal(restored[1].notes, "");
});

test("descarta produtos removidos, opções inválidas e excesso de quantidade", () => {
  saveSelection([
    { productId: "removido", selections: {}, quantity: 1 },
    { productId: "teste", selections: {}, quantity: 99 },
    { productId: "teste", selections: {}, quantity: 1, notes: "Outro" },
    { productId: "teste", selections: {}, quantity: 1.5 },
  ]);
  assert.equal(readSelection([product]).reduce((sum, item) => sum + item.quantity, 0), 99);
  saveSelection([{ productId: "teste", selections: { tamanho: ["removido"] }, quantity: 1 }]);
  const customized = { ...product, optionGroups: [{ id: "tamanho", minSelections: 1, maxSelections: 1, options: [] }] };
  assert.deepEqual(readSelection([customized]), []);
});

test("conserva seleção em memória quando o armazenamento falha e limita observações", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: {
    getItem() { throw new Error("Bloqueado"); },
    setItem() { throw new Error("Bloqueado"); },
  } });
  try {
    assert.equal(saveSelection([{ productId: "teste", selections: {}, quantity: 1, notes: "a".repeat(600) }]), false);
    assert.equal(readSelection([product])[0].notes.length, 500);
  } finally {
    if (previous) Object.defineProperty(globalThis, "sessionStorage", previous);
    else delete globalThis.sessionStorage;
  }
});


test("grupo removido não converte uma variante em produto simples", () => {
  saveSelection([{ productId: "teste", selections: { removido: ["extra"] }, quantity: 1 }]);
  assert.deepEqual(readSelection([product]), []);
});

test("formato corrompido preserva seleção em memória", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  let value = "[]";
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: {
    getItem: () => value, setItem: (_, next) => { value = next; },
  } });
  try {
    saveSelection([{ productId: "teste", selections: {}, quantity: 2 }]);
    value = "{}";
    assert.equal(readSelection([product])[0].quantity, 2);
  } finally {
    if (previous) Object.defineProperty(globalThis, "sessionStorage", previous);
    else delete globalThis.sessionStorage;
  }
});
