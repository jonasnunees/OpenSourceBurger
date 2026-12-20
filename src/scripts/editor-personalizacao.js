/** @file Editor de opções, quantidades e observações. */
import { MAX_UNIDADES_PRODUTO, MAX_OBSERVACAO_ITEM } from "../config/limites-comerciais.js";
import { dinheiro } from "./formatacao.js";
import { detalhesPersonalizacao } from "../config/personalizacao.js";
import { catalogImages } from "../config/cardapio.js";
import { criarGruposOpcoes } from "./opcoes-produto.js";

/**
 * Preenche as seções do editor sem duplicar os eventos e regras do carrinho.
 * Todos os textos do catálogo são inseridos como texto, nunca como HTML.
 * @param {HTMLDialogElement} dialog Diálogo de personalização.
 * @param {Object} product Produto atual.
 * @param {Object} item Item em edição.
 * @param {Object[]} catalog Produtos e quantidades selecionadas.
 * @param {number} maximum Limite de unidades.
 * @param {Function} onChange Atualização após alteração.
 * @returns {Object} Leituras e controles do editor.
 */
export function prepararEditor(dialog, product, item, catalog, maximum, onChange) {
  return montarEditor({ dialog, product, item, catalog, maximum, onChange });
}

/**
 * @param {Object} dados Contexto da edição.
 * @param {HTMLDialogElement} dados.dialog Diálogo de personalização.
 * @param {Object} dados.product Produto do catálogo atual.
 * @param {Object} dados.item Linha original.
 * @param {Object[]} dados.catalog Produtos com quantidades já selecionadas.
 * @param {number} dados.maximum Limite descontadas as outras variantes.
 * @param {Function} dados.onChange Recalcula a prévia.
 * @returns {Object} Leituras e controles do editor.
 */
export function montarEditor({ dialog, product, item, catalog, maximum, onChange }) {
  const details = detalhesPersonalizacao[product.id] ?? {};
  const enriched = { ...product, ...details };
  const tabs = dialog.querySelector("[data-personalization-tabs]");
  const groups = dialog.querySelector("[data-cart-groups]");
  const sections = [];
  const ingredients = dialog.querySelector("[data-personalization-ingredients]");
  const ingredientList = dialog.querySelector("[data-personalization-ingredient-list]");
  ingredientList.replaceChildren(...(enriched.ingredients ?? []).map((name) => {
    const li = document.createElement("li"); li.textContent = name; return li;
  }));
  ingredients.hidden = !ingredientList.children.length;
  if (!ingredients.hidden) sections.push({ name: "Ingredientes", panel: ingredients });
  groups.replaceChildren(...criarGruposOpcoes(product, item.selections));
  [...groups.children].forEach((panel, index) => sections.push({ name: product.optionGroups[index].name, panel }));

  const notes = dialog.querySelector("#observacoes-item");
  const quick = dialog.querySelector("[data-personalization-quick-notes]");
  const quickList = dialog.querySelector("[data-personalization-quick-note-list]");
  const quickOptions = enriched.quickNotes ?? [];
  const parts = (item.notes ?? "").split("; ");
  notes.value = parts.filter((part) => !quickOptions.some((option) => option.name === part)).join("; ");
  quick.hidden = !quickOptions.length;
  quick.disabled = false;
  quickList.replaceChildren(...quickOptions.map((option) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox"; input.value = option.name; input.checked = parts.includes(option.name);
    label.append(input, document.createTextNode(option.name)); return label;
  }));
  sections.push({ name: "Observações", panel: dialog.querySelector("[data-personalization-notes]") });
  /**
   * @returns {string} Observações combinadas.
   */
  const readNotes = () => [...quickList.querySelectorAll("input:checked")].map((input) => input.value).concat(notes.value.trim() ? [notes.value.trim()] : []).join("; ");
  /**
   * Sincroniza as observações rápidas e o texto livre.
   * @returns {void}
   */
  function updateNotes() {
    const length = readNotes().length;
    notes.setCustomValidity(length > MAX_OBSERVACAO_ITEM ? `Use até ${MAX_OBSERVACAO_ITEM} caracteres no total das observações.` : "");
    dialog.querySelector("#limite-observacoes-item").textContent = `${length} / ${MAX_OBSERVACAO_ITEM} caracteres, incluindo observações rápidas.`;
  }
  // As propriedades substituem os eventos da abertura anterior do editor.
  notes.oninput = () => { updateNotes(); onChange(); };
  quickList.onchange = () => { updateNotes(); onChange(); };
  updateNotes();

  const companionSection = dialog.querySelector("[data-personalization-companions]");
  const companionList = dialog.querySelector("[data-personalization-companion-list]");
  companionList.replaceChildren();
  for (const id of enriched.companionIds ?? []) {
    const companion = catalog.find((entry) => entry.id === id);
    if (!companion) continue;
    const row = dialog.ownerDocument.querySelector("#modelo-acompanhamento-personalizacao").content.firstElementChild.cloneNode(true);
    row.querySelector("[data-companion-name]").textContent = companion.name;
    row.querySelector("[data-companion-price]").textContent = dinheiro(companion.price);
    const image = row.querySelector("img");
    if (catalogImages[id]) image.src = new URL(catalogImages[id].path, new URL("../config/cardapio.js", import.meta.url)).href;
    else image.hidden = true;
    // Produtos com escolhas obrigatórias precisam de sua própria personalização.
    const available = Number.isSafeInteger(companion.price) && companion.price > 0 && companion.available !== false && !companion.optionGroups.some((group) => group.minSelections > 0);
    row.querySelector("[data-companion-unavailable]").hidden = available;
    const input = row.querySelector("input");
    input.dataset.productId = id;
    input.max = Math.max(0, MAX_UNIDADES_PRODUTO - (companion.selectedQuantity ?? 0));
    input.disabled = !available || Number(input.max) === 0;
    input.setAttribute("aria-label", `Quantidade de ${companion.name}`);
    row.querySelector('[role="group"]').setAttribute("aria-label", `Quantidade de ${companion.name}`);
    connectQuantity(row, input, "data-companion-decrease", "data-companion-increase");
    companionList.append(row);
  }
  if (companionList.children.length) sections.push({ name: "Leve Também", panel: companionSection });
  else companionSection.hidden = true;
  const quantityField = dialog.querySelector("[data-personalization-quantity]");
  quantityField.hidden = false; quantityField.disabled = false;
  const quantity = dialog.querySelector("[data-personalization-quantity-input]");
  quantity.disabled = false; quantity.max = maximum; quantity.value = item.quantity;
  connectQuantity(quantityField, quantity, "data-personalization-decrease", "data-personalization-increase");

  /**
   * @param {Element} container Contêiner dos controles.
   * @param {HTMLInputElement} input Campo da opção ou quantidade.
   * @param {string} decreaseAttribute Atributo do botão de diminuir.
   * @param {string} increaseAttribute Atributo do botão de aumentar.
   * @returns {void}
   */
  function connectQuantity(container, input, decreaseAttribute, increaseAttribute) {
    const decrease = container.querySelector(`[${decreaseAttribute}]`);
    const increase = container.querySelector(`[${increaseAttribute}]`);
    /**
     * Sincroniza os controles com os limites de quantidade.
     * @returns {void}
     */
    const update = () => {
      decrease.disabled = input.disabled || input.valueAsNumber <= Number(input.min);
      increase.disabled = input.disabled || input.valueAsNumber >= Number(input.max);
    };
    for (const [button, delta] of [[decrease, -1], [increase, 1]]) {
      button.onclick = () => { input.value = Math.min(Number(input.max), Math.max(Number(input.min), (input.valueAsNumber || Number(input.min)) + delta)); update(); onChange(); };
    }
    input.oninput = () => { update(); onChange(); };
    update();
  }

  // Abas com setas, Home e End; apenas a aba ativa entra na ordem de Tab.
  tabs.hidden = false; tabs.setAttribute("role", "tablist"); tabs.setAttribute("aria-label", "Seções de personalização");
  tabs.replaceChildren();
  sections.forEach(({ name, panel }, index) => {
    const button = dialog.ownerDocument.querySelector("#modelo-aba-personalizacao").content.firstElementChild.cloneNode(true);
    button.disabled = false; button.textContent = name; button.id = `aba-personalizacao-${index}`;
    panel.id = `painel-personalizacao-${index}`; panel.setAttribute("role", "tabpanel"); panel.setAttribute("aria-labelledby", button.id); panel.tabIndex = 0;
    button.setAttribute("role", "tab"); button.setAttribute("aria-controls", panel.id);
    button.onclick = () => activate(index);
    button.onkeydown = (event) => {
      const next = { ArrowRight: (index + 1) % sections.length, ArrowLeft: (index + sections.length - 1) % sections.length, Home: 0, End: sections.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault(); activate(next); tabs.children[next].focus();
    };
    tabs.append(button);
  });
  /**
   * @param {number} active Índice do painel ativo.
   * @returns {void}
   */
  function activate(active) {
    sections.forEach(({ panel }, index) => {
      panel.hidden = index !== active;
      tabs.children[index].setAttribute("aria-selected", String(index === active));
      tabs.children[index].tabIndex = index === active ? 0 : -1;
    });
    tabs.children[active].scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  activate(0);
  return {
    product: enriched,
    readNotes,
    /**
     * Lê o valor no momento da confirmação.
     * @returns {number} Quantidade ou NaN para campo vazio.
     */
    readQuantity: () => quantity.valueAsNumber,
    /**
     * Ignora acompanhamentos desativados ou com quantidade zero.
     * @returns {Object[]} Produtos escolhidos e respectivas quantidades.
     */
    readCompanions: () => [...companionList.querySelectorAll("input")].filter((input) => !input.disabled && input.valueAsNumber !== 0).map((input) => ({ productId: input.dataset.productId, quantity: input.valueAsNumber })),
    /**
     * Torna visível a primeira seção com erro de validação.
     * @returns {void} Mantém a aba atual se todos os campos forem válidos.
     */
    revealInvalid: () => {
      const index = sections.findIndex(({ panel }) => panel.querySelector(":invalid"));
      if (index >= 0) activate(index);
    },
  };
}
