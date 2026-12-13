import test from "node:test";
import assert from "node:assert/strict";
import { alterarItem } from "../src/scripts/regras-personalizacao.js";

const product = { id: "lanche", name: "Lanche", available: true, price: 2000, companionIds: ["bebida"], optionGroups: [{ id: "extra", name: "Adicionais", minSelections: 0, maxSelections: 1, options: [{ id: "queijo", name: "Queijo", available: true, price: 250 }] }] };
const drink = { id: "bebida", name: "Bebida", available: true, price: 500, optionGroups: [] };
const item = (notes = "", quantity = 1) => ({ productId: "lanche", price: 1, selections: { extra: [] }, quantity, notes });

test("edição recalcula preço, quantidade e acompanhamento sem modificar o original", () => {
  const original = [item()];
  const result = alterarItem(original, 0, product, { extra: ["queijo"] }, 2, "Sem cebola", [{ productId: "bebida", quantity: 3 }], [drink]);
  assert.equal(result[0].price, 2250);
  assert.equal(result[0].quantity, 2);
  assert.equal(result[0].notes, "Sem cebola");
  assert.equal(result[1].price * result[1].quantity, 1500);
  assert.equal(original[0].price, 1);
  assert.equal(original.length, 1);
});

test("edição agrupa escolhas iguais e preserva observações diferentes", () => {
  const original = [item(), item("Sem cebola", 2), item("Sem sal")];
  const result = alterarItem(original, 0, product, {}, 3, "Sem cebola");
  assert.equal(result.length, 2);
  assert.equal(result.find((entry) => entry.notes === "Sem cebola").quantity, 5);
  assert.equal(original[1].quantity, 2);
});

test("validação atômica rejeita excesso entre variantes e acompanhamento inválido", () => {
  const original = [item(), item("Sem cebola", 98)];
  assert.throws(() => alterarItem(original, 0, product, {}, 2, ""), /99 unidades/);
  assert.throws(() => alterarItem(original, 0, product, {}, 1, "", [{ productId: "outro", quantity: 1 }], [drink]), /inválido/);
  assert.equal(original[0].price, 1);
  assert.equal(original[1].quantity, 98);
});

test("rejeita frações, observações longas e indisponibilidade de acompanhamento", () => {
  assert.throws(() => alterarItem([item()], 0, product, {}, 1.5, ""), /inteira/);
  assert.throws(() => alterarItem([item()], 0, product, {}, 1, "a".repeat(501)), /500/);
  assert.throws(() => alterarItem([item()], 0, product, {}, 1, "", [{ productId: "bebida", quantity: 1 }], [{ ...drink, available: false }]), /indisponível/);
});
