/** @file Compartilha a seleção entre páginas e mantém uma cópia em memória quando a gravação falha. */
import { quantidadeValida } from "./validacoes-comerciais.js";
import { MAX_LINHAS_PEDIDO, MAX_UNIDADES_PRODUTO, MAX_OBSERVACAO_ITEM } from "../config/limites-comerciais.js";
import { prepareItem } from "./regras-cardapio.js";

const storageKey = "open-source-burger:selecao:v1";
let memorySelection = [];
let unsaved = false;

/**
 * Soma as variantes do mesmo produto para aplicar o limite por produto.
 * @param {Object[]} selection Itens atuais do pedido.
 * @param {string} id Identificador do produto.
 * @returns {number} Unidades selecionadas.
 */
export function quantityOf(selection, id) {
  return selection.filter((item) => item.productId === id).reduce((sum, item) => sum + item.quantity, 0);
}

// Nunca confia nos preços salvos: revalida as opções e usa o preço atual do produto.
/**
 * Restaura itens válidos com preços atuais e sem expor a cópia interna.
 * @param {Object[]} catalog Catálogo atualizado.
 * @returns {Object[]} Itens editáveis do carrinho.
 */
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
    for (const item of saved.slice(0, MAX_LINHAS_PEDIDO)) {
      try {
        if (!quantidadeValida(item.quantity)) continue;
        const product = catalog.find((product) => product.id === item.productId);
        const prepared = prepareItem(product, item.selections);
        // Observações são texto simples, limitado para não armazenar conteúdo excessivo.
        const notes = typeof item.notes === "string" ? item.notes.trim().slice(0, MAX_OBSERVACAO_ITEM) : "";
        // Agrupa variantes repetidas e aplica o limite ao produto inteiro.
        const quantity = quantityOf(restored, item.productId);
        if (quantity + item.quantity > MAX_UNIDADES_PRODUTO) continue;
        const existing = restored.find((entry) => entry.productId === item.productId && (entry.notes ?? "") === notes && JSON.stringify(entry.selections) === JSON.stringify(prepared.selections));
        if (existing) existing.quantity += item.quantity;
        else restored.push({ ...prepared, quantity: item.quantity, notes });
      } catch { /* Descarta apenas o item removido, inválido ou indisponível. */ }
    }
  }
  // O carrinho pode editar quantidades e opções antes de salvar novamente.
  memorySelection = structuredClone(restored);
  return restored;
}

/**
 * Preserva a seleção nesta página mesmo se a gravação falhar.
 * @param {Object[]} selection Itens atuais.
 * @returns {boolean} Se a seleção foi gravada na sessão.
 */
export function saveSelection(selection) {
  // Preços, nomes e descrições serão reconstruídos pelo catálogo ao restaurar.
  memorySelection = structuredClone(selection.map(({ productId, selections, quantity, notes }) => ({
    productId, selections, quantity,
    notes: typeof notes === "string" ? notes.trim().slice(0, MAX_OBSERVACAO_ITEM) : "",
  })));
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(memorySelection));
    unsaved = false;
    return true;
  } catch {
    // A interface deve avisar que navegar pode perder a seleção quando não houver armazenamento.
    unsaved = true;
    return false;
  }
}
