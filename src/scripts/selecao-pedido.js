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
  let total = 0;
  for (const item of selection) {
    if (item.productId === id) total += item.quantity;
  }
  return total;
}

/**
 * A ordem dos grupos e opções vem de prepareItem. Preço e quantidade podem
 * mudar sem criar outra variante, mas observações diferentes separam linhas.
 * @param {Object} item Linha preparada com as escolhas na ordem do catálogo.
 * @returns {string} Identificador local, nunca persistido.
 */
export function chaveVariante(item) {
  return JSON.stringify([item.productId, item.selections, item.notes ?? ""]);
}

/**
 * @param {unknown} notes Texto recebido da seleção ou da sessão.
 * @returns {string} Observação no formato de armazenamento.
 */
function normalizarNotas(notes) {
  return typeof notes === "string" ? notes.trim().slice(0, MAX_OBSERVACAO_ITEM) : "";
}

/**
 * Uma gravação recusada deixa a memória mais recente que a sessão.
 * @returns {Object[]} Dados ainda sujeitos à validação pelo catálogo.
 */
function lerDados() {
  if (unsaved) return memorySelection;
  try {
    const raw = sessionStorage.getItem(storageKey);
    const parsed = raw === null ? [] : JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Uma falha de leitura não deve descartar a última cópia desta página.
  }
  return memorySelection;
}

/**
 * Restaura itens válidos com preços atuais e sem expor a cópia interna.
 * @param {Object[]} catalog Catálogo atualizado.
 * @returns {Object[]} Itens editáveis do carrinho.
 */
export function readSelection(catalog) {
  if (!Array.isArray(catalog)) throw new TypeError("Informe o catálogo atualizado para restaurar a seleção.");
  const products = new Map(catalog.map((product) => [product.id, product]));
  const totals = new Map();
  const variants = new Map();
  for (const item of lerDados().slice(0, MAX_LINHAS_PEDIDO)) {
    if (!quantidadeValida(item?.quantity)) continue;
    const total = (totals.get(item.productId) ?? 0) + item.quantity;
    if (total > MAX_UNIDADES_PRODUTO) continue;
    let prepared;
    try {
      prepared = prepareItem(products.get(item.productId), item.selections);
    } catch {
      // Uma opção removida não consome o limite das demais variantes.
      continue;
    }
    totals.set(item.productId, total);
    const line = { ...prepared, quantity: item.quantity, notes: normalizarNotas(item.notes) };
    const key = chaveVariante(line);
    const existing = variants.get(key);
    if (existing) existing.quantity += line.quantity;
    else variants.set(key, line);
  }
  // O Map conserva a posição da primeira ocorrência de cada variante.
  const restored = [...variants.values()];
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
    notes: normalizarNotas(notes),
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
