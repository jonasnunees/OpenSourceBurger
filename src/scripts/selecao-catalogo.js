/** @file Seleção e resumo compartilhados pelo cardápio e pelas promoções. */
import { MAX_UNIDADES_PRODUTO } from "../config/limites-comerciais.js";
import { prepareItem } from "./regras-cardapio.js";
import { quantityOf, readSelection, saveSelection } from "./selecao-pedido.js";

const counters = document.querySelectorAll("[data-cart-count], [data-order-count]");
const unitLabel = document.querySelector("[data-order-unit]");
const bar = document.querySelector("[data-order-bar]");
const opener = document.querySelector("[data-open-cart]");
const review = document.querySelector("[data-close-order]");
const announcement = document.querySelector("[data-selection-feedback]");

for (const trigger of [opener, review]) {
  trigger.addEventListener("click", () => {
    location.href = new URL("../../pages/carrinho.html", import.meta.url).href;
  });
}

/**
 * Durante a revalidação, os indicadores anteriores já não representam o pedido atual.
 * @returns {void}
 */
export function suspenderResumo() {
  opener.disabled = review.disabled = bar.hidden = true;
  opener.setAttribute("aria-label", "Meu carrinho");
  for (const counter of counters) counter.hidden = true;
  document.body.classList.remove("has-order-summary");
  if (announcement) announcement.textContent = "";
}

/**
 * @param {Object[]} selection Todos os itens, inclusive os de outras categorias.
 * @returns {void}
 */
function updateOrderSummary(selection) {
  const count = selection.reduce((sum, item) => sum + item.quantity, 0);
  const unit = count === 1 ? "item" : "itens";
  for (const counter of counters) {
    counter.textContent = count;
    counter.hidden = count === 0;
  }
  unitLabel.textContent = unit;
  bar.hidden = count === 0;
  if (announcement) document.body.classList.toggle("has-order-summary", count > 0);
  opener.disabled = false;
  opener.setAttribute("aria-label", `Revisar pedido, ${count} ${unit}`);
  review.disabled = count === 0;
}

/**
 * Revalida a seleção pelo catálogo completo antes de filtrar os cartões da página.
 * @param {Object[]} products Produtos disponíveis da API.
 * @returns {Object} Operações da seleção desta montagem.
 */
export function criarSelecao(products) {
  const selection = readSelection(products);
  updateOrderSummary(selection);

  /**
   * @param {string} id Identificador do produto.
   * @returns {number} Total de todas as variantes.
   */
  function quantidade(id) {
    return quantityOf(selection, id);
  }

  /**
   * @param {HTMLElement} feedback Destino do aviso de falha de gravação.
   * @returns {void}
   */
  function sincronizar(feedback) {
    const saved = saveSelection(selection);
    feedback.textContent = saved
      ? ""
      : announcement
        ? "Não foi possível salvar a seleção. Ao sair desta página, os itens adicionados aqui podem ser perdidos."
        : "Não foi possível salvar a seleção. Os itens podem ser perdidos ao sair desta página.";
    updateOrderSummary(selection);
  }

  /**
   * prepareItem ordena as opções para que a mesma combinação seja agrupada.
   * @param {Object} product Produto da API.
   * @param {HTMLElement} feedback Região de avisos.
   * @param {Object} [choices] Escolhas por grupo.
   * @returns {void}
   */
  function adicionar(product, feedback, choices) {
    if (quantidade(product.id) >= MAX_UNIDADES_PRODUTO) return;
    const item = prepareItem(product, choices);
    const key = JSON.stringify(item.selections);
    const existing = selection.find(
      (entry) => entry.productId === product.id && !entry.notes && JSON.stringify(entry.selections) === key,
    );
    if (existing) existing.quantity += 1;
    else selection.push({ ...item, quantity: 1 });
    sincronizar(feedback);
    if (announcement) announcement.textContent = `${product.name} adicionado ao carrinho.`;
  }

  /**
   * @param {string} id Produto cuja última variante será reduzida.
   * @param {HTMLElement} feedback Região de avisos.
   * @returns {void}
   */
  function remover(id, feedback) {
    const index = selection.findLastIndex((item) => item.productId === id);
    if (index < 0) return;
    if (selection[index].quantity > 1) selection[index].quantity -= 1;
    else selection.splice(index, 1);
    sincronizar(feedback);
  }

  return { quantidade, adicionar, remover };
}
