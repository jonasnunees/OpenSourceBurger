/**
 * @file Coordena a seleção, a personalização e os cupons do carrinho.
 * O catálogo remoto fornece os preços usados para restaurar a seleção.
 */
import { prepararEditor } from "./editor-personalizacao.js";
import { alterarItem } from "./regras-personalizacao.js";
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
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
/**
 * @param {number} cents Valor em centavos.
 * @returns {string} Valor em reais no formato brasileiro.
 */
const money = (cents) => currency.format(cents / 100);
const atualizarCupom = montarCupomCarrinho(money);
let products = [];
let selection = [];
let editingIndex = -1;
let returnFocus;
let loading = false;
let editor;
// A validação manual revela a aba do campo inválido antes de dar foco nele.
form.noValidate = true;

/**
 * @param {string} id Identificador do produto.
 * @returns {number} Quantidade somada de todas as variantes do produto.
 */
function quantityOf(id) {
  return selection.filter((item) => item.productId === id).reduce((sum, item) => sum + item.quantity, 0);
}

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
 * Reconstrói os cartões e recupera a posição do teclado após uma alteração.
 * @param {number} [focusIndex] Índice do cartão que deve receber o foco.
 * @param {string} [focusSelector] Seletor do controle dentro do cartão.
 * @param {boolean} [restaurarCupom=false] Indica se deve recuperar o cupom ao carregar.
 * @returns {void}
 */
function render(focusIndex, focusSelector = "[data-cart-quantity]", restaurarCupom = false) {
  list.replaceChildren(...selection.map((item, index) => {
    const product = products.find((entry) => entry.id === item.productId);
    const row = template.content.firstElementChild.cloneNode(true);
    const title = row.querySelector("h2");
    title.id = `titulo-item-${index}`;
    title.textContent = product.name;
    row.querySelector("article").setAttribute("aria-labelledby", title.id);
    row.querySelector("[data-cart-item-price]").textContent = money(item.price);
    row.querySelector("[data-cart-item-quantity]").textContent = item.quantity;
    row.querySelector("[data-cart-item-total]").textContent = money(item.price * item.quantity);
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
    input.max = 99 - quantityOf(item.productId) + item.quantity;
    input.setAttribute("aria-label", `Quantidade de ${product.name}, item ${index + 1}`);
    input.addEventListener("change", () => {
      if (!input.checkValidity() || !Number.isSafeInteger(input.valueAsNumber)) {
        input.reportValidity();
        input.value = item.quantity;
        feedback.textContent = `Informe uma quantidade inteira de 1 a ${input.max}.`;
        return;
      }
      item.quantity = input.valueAsNumber;
      persist("Quantidade atualizada.");
      render(index);
    });
    for (const [attribute, delta] of [["data-cart-decrease", -1], ["data-cart-increase", 1]]) {
      const button = row.querySelector(`[${attribute}]`);
      button.disabled = delta < 0 ? item.quantity <= 1 : quantityOf(item.productId) >= 99;
      button.setAttribute("aria-label", `${delta < 0 ? "Diminuir" : "Aumentar"} quantidade de ${product.name}, item ${index + 1}`);
      button.addEventListener("click", () => {
        item.quantity += delta;
        persist("Quantidade atualizada.");
        render(index, `[${attribute}]`);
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
      selection.splice(index, 1);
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
  const product = products.find((entry) => entry.id === selection[editingIndex].productId);
  return Object.fromEntries(product.optionGroups.map((group) => [group.id,
    [...groups.querySelectorAll("input")].filter((input) => input.name === group.id && input.checked && input.value).map((input) => input.value),
  ]));
}

/**
 * Aplica as mesmas regras de quantidade e extras na prévia e na confirmação.
 * @returns {ReturnType<typeof alterarItem>} Seleção validada com as alterações do editor.
 */
function updatedSelection() {
  return alterarItem(selection, editingIndex, editor.product, readChoices(), editor.readQuantity(), editor.readNotes(), editor.readCompanions(), products);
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
    editPrice.textContent = `Total da personalização: ${money(nextTotal - previousTotal + previousItem.price * previousItem.quantity)}`;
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
  const product = products.find((entry) => entry.id === item.productId);
  document.querySelector("#titulo-edicao").textContent = product.name;
  editError.textContent = "";
  editor = prepararEditor(dialog, product, item, products.map((entry) => ({ ...entry, selectedQuantity: quantityOf(entry.id) })),
    99 - quantityOf(item.productId) + item.quantity, updatePrice);
  updatePrice();
  dialog.showModal();
  dialog.querySelector(".personalization-content").scrollTop = 0;
}

// Aplica exclusividade e limites já definidos pelo catálogo, sem criar regras locais.
groups.addEventListener("change", (event) => {
  const product = products.find((entry) => entry.id === selection[editingIndex].productId);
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
