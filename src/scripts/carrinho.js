/**
 * @file Coordena a seleção, a personalização e os cupons do carrinho.
 * O catálogo remoto fornece os preços usados para restaurar a seleção.
 */
import { MAX_UNIDADES_PRODUTO } from "../config/limites-comerciais.js";
import { dinheiro } from "./formatacao.js";
import { montarEditor } from "./editor-personalizacao.js";
import { prepararAlteracao } from "./regras-personalizacao.js";
import { ajustarEscolha } from "./opcoes-produto.js";
import { mountNavigation } from "../components/navegacao.js";
import { carregarProdutos } from "./catalogo-remoto.js";
import { readSelection, saveSelection } from "./selecao-pedido.js";
import { montarCupomCarrinho } from "./cupom-carrinho.js";

mountNavigation(document.querySelector("[data-navigation]"));

const list = document.querySelector("[data-cart-items]");
const template = document.querySelector("#modelo-item-carrinho");
const status = document.querySelector("[data-cart-status]");
const retry = document.querySelector("[data-cart-retry]");
const feedback = document.querySelector("[data-cart-feedback]");
const content = document.querySelector("[data-cart-content]");
const empty = document.querySelector("[data-cart-empty]");
const dialog = document.querySelector(".cart-editor");
const form = document.querySelector("[data-cart-edit-form]");
const groups = document.querySelector("[data-cart-groups]");
const editError = document.querySelector("[data-cart-edit-error]");
const editPrice = document.querySelector("[data-cart-edit-price]");
const atualizarCupom = montarCupomCarrinho(dinheiro);
let products = [];
let productsById = new Map();
let selection = [];
let editingIndex = -1;
let returnFocus;
let loading = false;
let editor;
// A validação manual revela a aba do campo inválido antes de dar foco nele.
form.noValidate = true;

/**
 * Avisa se a alteração ficou disponível apenas na memória da página.
 * @param {string} message Confirmação da alteração feita no carrinho.
 * @returns {void}
 */
function persist(message) {
  const saved = saveSelection(selection);
  feedback.textContent = message + (saved ? "" : " Não foi possível salvar a seleção. Ela pode ser perdida ao sair desta página.");
}

/**
 * Evita percorrer todas as variantes a cada cartão ou acompanhamento.
 * @returns {Map<string, number>} Totais válidos apenas para a seleção atual.
 */
function totaisPorProduto() {
  const totals = new Map();
  for (const { productId, quantity } of selection) {
    totals.set(productId, (totals.get(productId) ?? 0) + quantity);
  }
  return totals;
}

/**
 * @param {number} index Linha alterada.
 * @param {number} quantity Quantidade validada pelo controle.
 * @param {string} [focusSelector] Controle que deve recuperar o foco.
 * @returns {void}
 */
function atualizarQuantidade(index, quantity, focusSelector) {
  selection = selection.map((item, position) => position === index ? { ...item, quantity } : item);
  persist("Quantidade atualizada.");
  render(index, focusSelector);
}

/**
 * Reconstrói os cartões e recupera a posição do teclado após uma alteração.
 * @param {number} [focusIndex] Índice do cartão que deve receber o foco.
 * @param {string} [focusSelector] Seletor do controle dentro do cartão.
 * @param {boolean} [restaurarCupom=false] Indica se deve recuperar o cupom ao carregar.
 * @returns {void}
 */
function render(focusIndex, focusSelector = "[data-cart-quantity]", restaurarCupom = false) {
  const totals = totaisPorProduto();
  list.replaceChildren(...selection.map((item, index) => {
    const product = productsById.get(item.productId);
    const row = template.content.firstElementChild.cloneNode(true);
    const title = row.querySelector("h2");
    title.id = `titulo-item-${index}`;
    title.textContent = product.name;
    row.querySelector("article").setAttribute("aria-labelledby", title.id);
    row.querySelector("[data-cart-item-price]").textContent = dinheiro(item.price);
    row.querySelector("[data-cart-item-quantity]").textContent = item.quantity;
    row.querySelector("[data-cart-item-total]").textContent = dinheiro(item.price * item.quantity);
    const options = row.querySelector("[data-cart-item-options]");
    for (const group of product.optionGroups) {
      const chosen = group.options.filter((option) => item.selections[group.id]?.includes(option.id));
      if (!chosen.length) continue;
      const detail = document.createElement("li");
      detail.textContent = `${group.name}: ${chosen.map((option) => option.name).join(", ")}`;
      options.append(detail);
    }
    const observation = row.querySelector("[data-cart-item-notes]");
    observation.textContent = item.notes ?? "";
    observation.hidden = !item.notes;
    if (!options.children.length && !item.notes) {
      observation.hidden = false;
      observation.textContent = "Sem personalizações ou observações.";
    }
    row.querySelector(".cart-quantity").setAttribute("aria-label", `Quantidade de ${product.name}, item ${index + 1}`);
    const input = row.querySelector("[data-cart-quantity]");
    input.disabled = false;
    input.value = item.quantity;
    input.max = MAX_UNIDADES_PRODUTO - totals.get(item.productId) + item.quantity;
    input.setAttribute("aria-label", `Quantidade de ${product.name}, item ${index + 1}`);
    input.addEventListener("change", () => {
      if (!input.checkValidity() || !Number.isSafeInteger(input.valueAsNumber)) {
        input.reportValidity();
        input.value = item.quantity;
        feedback.textContent = `Informe uma quantidade inteira de 1 a ${input.max}.`;
        return;
      }
      atualizarQuantidade(index, input.valueAsNumber);
    });
    for (const [attribute, delta] of [["data-cart-decrease", -1], ["data-cart-increase", 1]]) {
      const button = row.querySelector(`[${attribute}]`);
      button.disabled = delta < 0 ? item.quantity <= 1 : totals.get(item.productId) >= MAX_UNIDADES_PRODUTO;
      button.setAttribute("aria-label", `${delta < 0 ? "Diminuir" : "Aumentar"} quantidade de ${product.name}, item ${index + 1}`);
      button.addEventListener("click", () => {
        atualizarQuantidade(index, item.quantity + delta, `[${attribute}]`);
      });
    }
    const customize = row.querySelector("[data-cart-customize]");
    customize.disabled = false;
    customize.setAttribute("aria-label", `Personalizar ${product.name}, item ${index + 1}`);
    customize.addEventListener("click", () => openEditor(index, customize));
    const remove = row.querySelector("[data-cart-remove]");
    remove.disabled = false;
    remove.setAttribute("aria-label", `Remover ${product.name}, item ${index + 1}`);
    remove.addEventListener("click", () => {
      selection = selection.filter((_, position) => position !== index);
      persist(`${product.name} removido do carrinho.`);
      render(Math.min(index, selection.length - 1), "[data-cart-remove]");
    });
    return row;
  }));
  const count = selection.reduce((sum, item) => sum + item.quantity, 0);
  document.querySelector("[data-cart-count]").textContent = count;
  document.querySelector("[data-cart-count]").hidden = count === 0;
  document.querySelector("[data-cart-item-count]").textContent = `${count} ${count === 1 ? "item" : "itens"}`;
  atualizarCupom(selection, restaurarCupom);
  content.hidden = count === 0;
  empty.hidden = count !== 0;
  if (focusIndex !== undefined) {
    const target = list.children[focusIndex]?.querySelector(focusSelector);
    (target && !target.disabled ? target : list.children[focusIndex]?.querySelector("input") ?? empty.querySelector("a")).focus();
  }
}

/**
 * @returns {Record<string, string[]>} Identificadores marcados por grupo, inclusive grupos vazios.
 */
function readChoices() {
  const product = editor.product;
  return Object.fromEntries(product.optionGroups.map((group) => [group.id,
    [...groups.querySelectorAll("input")].filter((input) => input.name === group.id && input.checked && input.value).map((input) => input.value),
  ]));
}

/**
 * Aplica as mesmas regras de quantidade e extras na prévia e na confirmação.
 * @returns {ReturnType<typeof prepararAlteracao>} Seleção validada com as alterações do editor.
 */
function updatedSelection() {
  return prepararAlteracao({
    selection,
    index: editingIndex,
    product: editor.product,
    choices: readChoices(),
    quantity: editor.readQuantity(),
    notes: editor.readNotes(),
    companions: editor.readCompanions(),
    catalog: products,
  });
}

/**
 * Usa a diferença entre os totais para incluir acompanhamentos na prévia.
 * @returns {void}
 */
function updatePrice() {
  if (!editor) return;
  try {
    const next = updatedSelection();
    const previousTotal = selection.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const nextTotal = next.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const previousItem = selection[editingIndex];
    editPrice.textContent = `Total da personalização: ${dinheiro(nextTotal - previousTotal + previousItem.price * previousItem.quantity)}`;
    editError.textContent = "";
  } catch (error) {
    editPrice.textContent = "Complete as escolhas para calcular o total.";
    editError.textContent = error.message;
  }
}

/**
 * Desconta as outras variantes do limite de quantidade disponível no editor.
 * @param {number} index Posição do item na seleção.
 * @param {HTMLElement} trigger Controle que recupera o foco ao fechar o diálogo.
 * @returns {void}
 */
function openEditor(index, trigger) {
  editingIndex = index;
  returnFocus = trigger;
  const item = selection[index];
  const product = productsById.get(item.productId);
  document.querySelector("#titulo-edicao").textContent = product.name;
  editError.textContent = "";
  const totals = totaisPorProduto();
  editor = montarEditor({
    dialog,
    product,
    item,
    catalog: products.map((entry) => ({ ...entry, selectedQuantity: totals.get(entry.id) ?? 0 })),
    maximum: MAX_UNIDADES_PRODUTO - totals.get(item.productId) + item.quantity,
    onChange: updatePrice,
  });
  updatePrice();
  dialog.showModal();
  dialog.querySelector(".personalization-content").scrollTop = 0;
}

// Aplica exclusividade e limites já definidos pelo catálogo, sem criar regras locais.
groups.addEventListener("change", (event) => {
  const product = editor.product;
  editError.textContent = ajustarEscolha(product, groups, event.target);
  updatePrice();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  editor.revealInvalid();
  if (!form.reportValidity()) return;
  try {
    selection = updatedSelection();
    persist("Personalização atualizada.");
    dialog.close();
    render();
    list.children[Math.min(editingIndex, selection.length - 1)]?.querySelector("[data-cart-customize]").focus();
  } catch (error) { editError.textContent = error.message; }
});

dialog.addEventListener("close", () => {
  if (returnFocus?.isConnected) returnFocus.focus();
});
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});

/**
 * Aguarda o catálogo antes de ler a seleção para preservar os itens se a API falhar.
 * @returns {Promise<void>} Conclui após atualizar a tela ou oferecer nova tentativa.
 */
async function load() {
  if (loading) return;
  loading = true;
  if (dialog.open) dialog.close();
  const fromRetry = document.activeElement === retry;
  content.hidden = true;
  empty.hidden = true;
  retry.hidden = true;
  status.hidden = false;
  status.textContent = "Carregando carrinho.";
  try {
    products = await carregarProdutos();
    productsById = new Map(products.map((product) => [product.id, product]));
    selection = readSelection(products);
    persist("Os preços e as opções foram atualizados. Itens indisponíveis são removidos da seleção.");
    render(undefined, undefined, true);
    status.hidden = true;
    if (fromRetry) document.querySelector("#titulo-carrinho").focus();
  } catch {
    status.textContent = "Não foi possível carregar o carrinho. Sua seleção foi preservada. Tente novamente.";
    retry.hidden = false;
    retry.disabled = false;
  } finally { loading = false; }
}

retry.addEventListener("click", load);
window.addEventListener("pageshow", (event) => { if (event.persisted) load(); });
load();
