// Compartilha a seleção entre cardápio e promoções, sem depender dos elementos da tela.
import { prepareItem } from "./regras-cardapio.js";

const storageKey = "open-source-burger:selecao:v1";
let memorySelection = [];
let unsaved = false;

// Nunca confia nos preços salvos: revalida as opções e usa o preço atual do produto.
export function readSelection(catalog) {
  if (!Array.isArray(catalog)) throw new TypeError("Informe o catálogo atualizado para restaurar a seleção.");
  let saved = memorySelection;
  try {
    if (!unsaved) {
      const raw = sessionStorage.getItem(storageKey);
      const parsed = raw === null ? memorySelection : JSON.parse(raw);
      if (Array.isArray(parsed)) saved = parsed;
    }
  }
  catch { /* Se o armazenamento falhar, conserva a seleção em memória nesta página. */ }
  const restored = [];
  if (Array.isArray(saved)) {
    for (const item of saved.slice(0, 200)) {
      try {
        if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) continue;
        const product = catalog.find((product) => product.id === item.productId);
        const prepared = prepareItem(product, item.selections);
        // Observações são texto simples, limitado para não armazenar conteúdo excessivo.
        const notes = typeof item.notes === "string" ? item.notes.trim().slice(0, 500) : "";
        // Agrupa variantes repetidas e aplica o limite ao produto inteiro.
        const quantity = restored.filter((entry) => entry.productId === item.productId).reduce((sum, entry) => sum + entry.quantity, 0);
        if (quantity + item.quantity > 99) continue;
        const existing = restored.find((entry) => entry.productId === item.productId && (entry.notes ?? "") === notes && JSON.stringify(entry.selections) === JSON.stringify(prepared.selections));
        if (existing) existing.quantity += item.quantity;
        else restored.push({ ...prepared, quantity: item.quantity, notes });
      } catch { /* Descarta apenas o item removido, inválido ou indisponível. */ }
    }
  }
  memorySelection = restored;
  return restored;
}

export function saveSelection(selection) {
  memorySelection = selection;
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(selection));
    unsaved = false;
    return true;
  } catch {
    // A interface deve avisar que navegar pode perder a seleção quando não houver armazenamento.
    unsaved = true;
    return false;
  }
}
