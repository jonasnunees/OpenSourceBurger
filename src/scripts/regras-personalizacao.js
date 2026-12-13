import { prepareItem } from "./regras-cardapio.js";

// Prepara toda a alteração antes de gravar: se qualquer escolha for inválida,
// o carrinho original permanece intacto, inclusive seus acompanhamentos.
export function alterarItem(selection, index, product, choices, quantity, notes, companions = [], catalog = []) {
  if (!selection[index] || selection[index].productId !== product.id) throw new Error("Item não encontrado.");
  if (typeof notes !== "string" || notes.length > 500) throw new Error("Use até 500 caracteres nas observações.");
  const result = selection.filter((_, position) => position !== index).map((item) => ({ ...item }));
  function incluir(current, selections, count, observation = "") {
    if (!Number.isSafeInteger(count) || count < 1 || count > 99) throw new Error("Informe uma quantidade inteira de 1 a 99.");
    const prepared = prepareItem(current, selections);
    const total = result.filter((item) => item.productId === current.id).reduce((sum, item) => sum + item.quantity, 0);
    if (total + count > 99) throw new Error(`O limite é de 99 unidades de ${current.name}, somando todas as versões.`);
    const updated = { ...prepared, quantity: count, notes: observation.trim() };
    const existing = result.find((item) => item.productId === updated.productId && (item.notes ?? "") === updated.notes && JSON.stringify(item.selections) === JSON.stringify(updated.selections));
    if (existing) existing.quantity += count;
    else result.push(updated);
  }
  incluir(product, choices, quantity, notes);
  for (const companion of companions) {
    if (!product.companionIds?.includes(companion.productId)) throw new Error("Acompanhamento inválido.");
    incluir(catalog.find((item) => item.id === companion.productId), {}, companion.quantity);
  }
  return result;
}
