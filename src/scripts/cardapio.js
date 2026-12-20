/** @file Navegação e seleção de produtos do cardápio. */
import { MAX_UNIDADES_PRODUTO } from "../config/limites-comerciais.js";
import { dinheiro } from "./formatacao.js";
import { criarGruposOpcoes, ajustarEscolha } from "./opcoes-produto.js";
// Coordena a tela. Preços, apresentação e regras permanecem em módulos separados.
import { quantityOf, readSelection, saveSelection } from "./selecao-pedido.js";
import { carregarProdutos, prepararCatalogo } from "./catalogo-remoto.js";
import { catalogImages } from "../config/cardapio.js";
import { imagemPublicaProdutoValida } from './regras-produtos.js';
import { filterProducts, normalizeSearch, startingPrice, prepareItem } from "./regras-cardapio.js";
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"));

/**
 * Libera os controles da montagem anterior ao restaurar a página.
 * @returns {void}
 */
let limparCardapio = () => {};

/**
 * Inicia os controles somente depois de receber os preços reais do banco.
 * @param {Object[]} products Produtos do catálogo.
 * @returns {void}
 */
function iniciarCardapio(products) {
  limparCardapio();
  // Substitui controles para retirar eventos antigos ao revalidar pelo histórico.
  for (const element of document.querySelectorAll("#formulario-personalizacao, .catalog-tabs, #buscar-produto, [data-open-cart], [data-close-order]")) {
    element.replaceWith(element.cloneNode(true));
  }
  document.querySelectorAll("[data-category]").forEach((list) => list.replaceChildren());
  const catalog = prepararCatalogo(products, [...document.querySelectorAll("[data-category]")].map((lista) => lista.dataset.category));
  const search = document.querySelector("#buscar-produto");
  const tabs = [...document.querySelectorAll(".catalog-tabs a")];
  const panels = [...document.querySelectorAll(".catalog-panel")];
  const results = document.querySelector("#resultado-produtos");
  const customization = document.querySelector("#personalizar-produto");
  const customizationForm = document.querySelector("#formulario-personalizacao");
  const template = document.querySelector("#modelo-produto");
  const cards = new Map();
  let selectedCategory = panels[0].id;
  let currentProduct;
  let modalTrigger;
  let selection = readSelection(products);

  /**
   * Persiste apenas a seleção nesta aba, sem login, saldo fictício ou dados pessoais.
   * @returns {void}
   */
  function updateSelection() {
    if (!saveSelection(selection)) {
      document.querySelector("[data-storage-feedback]").textContent = "Não foi possível salvar a seleção. Os itens podem ser perdidos ao sair desta página.";
    }
    const count = selection.reduce((sum, item) => sum + item.quantity, 0);
    for (const product of catalog) {
      const card = cards.get(product.id);
      const quantity = quantityOf(selection, product.id);
      card.querySelector("[data-product-quantity]").textContent = quantity;
      card.querySelector("[data-decrease]").disabled = quantity === 0;
      card.querySelector("[data-increase]").disabled = quantity >= MAX_UNIDADES_PRODUTO || startingPrice(product) === null;
    }
    for (const counter of document.querySelectorAll("[data-cart-count], [data-order-count]")) {
      counter.textContent = count;
      counter.hidden = count === 0;
    }
    document.querySelector("[data-order-bar]").hidden = count === 0;
    document.querySelector("[data-order-unit]").textContent = count === 1 ? "item" : "itens";
    const opener = document.querySelector("[data-open-cart]");
    opener.disabled = false;
    opener.setAttribute("aria-label", `Revisar pedido, ${count} ${count === 1 ? "item" : "itens"}`);
    opener.removeAttribute("aria-controls");
    opener.removeAttribute("aria-haspopup");
    document.querySelector("[data-close-order]").disabled = count === 0;
  }

  /**
   * @param {Object} product Produto atual.
   * @param {Object} [choices] Escolhas por grupo.
   * @returns {void}
   */
  function addProduct(product, choices = {}) {
    if (quantityOf(selection, product.id) >= MAX_UNIDADES_PRODUTO) return;
    const item = prepareItem(product, choices);
    const existing = selection.find((entry) => entry.productId === item.productId && !entry.notes && JSON.stringify(entry.selections) === JSON.stringify(item.selections));
    if (existing) existing.quantity += 1;
    else selection.push({ ...item, quantity: 1 });
    updateSelection();
  }

  /**
   * Remove a última variante adicionada, preservando as demais personalizações.
   * @param {string} id Identificador.
   * @returns {void}
   */
  function removeProduct(id) {
    const index = selection.findLastIndex((item) => item.productId === id);
    if (index < 0) return;
    if (selection[index].quantity > 1) selection[index].quantity -= 1;
    else selection.splice(index, 1);
    updateSelection();
  }

  /**
   * @param {HTMLDialogElement} dialog Diálogo de personalização.
   * @param {HTMLElement} trigger Controle de abertura.
   * @returns {void}
   */
  function showDialog(dialog, trigger) {
    modalTrigger = trigger;
    dialog.showModal();
  }

  // Devolve o foco ao botão que abriu a personalização.
  for (const dialog of [customization]) {
    dialog.addEventListener("close", () => {
      if (modalTrigger?.isConnected && !modalTrigger.closest("[hidden]")) modalTrigger.focus();
      else document.querySelector("[data-open-cart]").focus();
    });
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
  }

  /**
   * @returns {Record<string,string[]>} Escolhas por grupo.
   */
  function readChoices() {
    return Object.fromEntries(currentProduct.optionGroups.map((group) => [
      group.id,
      [...customizationForm.elements].filter((input) => input.name === group.id && input.checked && input.value).map((input) => input.value),
    ]));
  }

  /**
   * Exibe o preço da combinação ou o valor inicial enquanto faltam escolhas.
   * @returns {void}
   */
  function updateCustomizationPrice() {
    const display = document.querySelector("[data-customization-price]");
    try { display.textContent = `Valor por unidade: ${dinheiro(prepareItem(currentProduct, readChoices()).price)}`; }
    catch { display.textContent = `A partir de ${dinheiro(startingPrice(currentProduct))}. Complete as escolhas obrigatórias.`; }
  }

  /**
   * @param {Object} product Produto atual.
   * @param {HTMLElement} trigger Controle de abertura.
   * @returns {void}
   */
  function customizeProduct(product, trigger) {
    currentProduct = product;
    document.querySelector("#titulo-personalizacao").textContent = product.name;
    document.querySelector("[data-customization-error]").textContent = "";
    document.querySelector("[data-option-groups]").replaceChildren(...criarGruposOpcoes(product));
    updateCustomizationPrice();
    showDialog(customization, trigger);
  }

  customizationForm.addEventListener("change", (event) => {
    document.querySelector("[data-customization-error]").textContent = ajustarEscolha(currentProduct, customizationForm, event.target);
    updateCustomizationPrice();
  });

  customizationForm.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      addProduct(currentProduct, readChoices());
      customization.close();
    } catch (error) { document.querySelector("[data-customization-error]").textContent = error.message; }
  });

  // Monta cada cartão uma única vez; pesquisa e troca de aba apenas alternam sua visibilidade.
  for (const product of catalog) {
    const card = template.content.firstElementChild.cloneNode(true);
    card.querySelector("[data-product-name]").textContent = product.name;
    card.querySelector("[data-product-description]").textContent = product.description;
    const price = startingPrice(product);
    card.querySelector("[data-product-price]").textContent = price === null ? "Preço indisponível" : `${product.startingPrice ? "a partir de " : ""}${dinheiro(price)}`;
    card.querySelector("[data-product-unavailable]").hidden = price !== null;
    const image = card.querySelector("[data-product-image]");
    const asset = product.imageUrl === undefined ? catalogImages[product.id] : null;
    if (product === catalog[0]) { image.loading = "eager"; image.fetchPriority = "high"; }
    if (product.imageUrl && imagemPublicaProdutoValida(product.imageUrl)) image.src = product.imageUrl;
    else if (asset) image.src = new URL(asset.path, new URL("../config/cardapio.js", import.meta.url)).href;
    else {
      image.hidden = true;
      const notice = document.createElement("span");
      notice.className = "catalog-image-unavailable";
      notice.textContent = "Imagem indisponível";
      image.parentElement.append(notice);
    }
    image.addEventListener("error", () => {
      image.hidden = true;
      const notice = document.createElement("span");
      notice.className = "catalog-image-unavailable";
      notice.textContent = "Imagem indisponível";
      image.parentElement.append(notice);
    }, { once: true });
    card.querySelector(".catalog-quantity").setAttribute("aria-label", `Quantidade de ${product.name}`);
    const increase = card.querySelector("[data-increase]");
    increase.setAttribute("aria-label", `Adicionar uma unidade de ${product.name}`);
    increase.addEventListener("click", () => {
      if (product.optionGroups.length) customizeProduct(product, increase);
      else addProduct(product);
    });
    const decrease = card.querySelector("[data-decrease]");
    decrease.setAttribute("aria-label", `Remover uma unidade de ${product.name}`);
    decrease.addEventListener("click", () => removeProduct(product.id));
    cards.set(product.id, card);
    document.querySelector(`[data-category="${product.categoryId}"]`).append(card);
  }

  for (const trigger of document.querySelectorAll("[data-open-cart], [data-close-order]")) {
    trigger.addEventListener("click", () => { location.href = new URL("../../pages/carrinho.html", import.meta.url).href; });
  }

  /**
   * Sem termo de busca, mostra somente a categoria ativa. A pesquisa percorre todas.
   * @returns {void}
   */
  function renderCatalog() {
    const searching = Boolean(normalizeSearch(search.value));
    const matching = new Set(filterProducts(catalog, search.value).map((product) => product.id));
    let count = 0;
    for (const panel of panels) {
      let panelCount = 0;
      for (const product of catalog.filter((product) => product.categoryId === panel.querySelector("[data-category]").dataset.category)) {
        const visible = matching.has(product.id) && (searching || panel.id === selectedCategory);
        cards.get(product.id).hidden = !visible;
        if (visible) panelCount += 1;
      }
      panel.hidden = searching ? panelCount === 0 : panel.id !== selectedCategory;
      panel.querySelector("h2").classList.toggle("visually-hidden", !searching);
      count += panelCount;
      // Resultados globais são seções comuns, sem painéis de abas escondidos do controle.
      if (searching) panel.removeAttribute("role");
      else panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", searching ? panel.querySelector("h2").id : `aba-${panel.id}`);
    }
    document.querySelector(".catalog-tabs").hidden = searching;
    document.querySelector("[data-empty-results]").hidden = count !== 0;
    results.textContent = `${count} produto(s) encontrado(s)${searching ? " em todas as categorias" : ""}.`;
    for (const tab of tabs) {
      const active = tab.hash === `#${selectedCategory}`;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    }
  }

  /**
   * @param {number} index Índice da aba.
   * @param {boolean} [focus] Mover o foco para a aba.
   * @returns {void}
   */
  function activateTab(index, focus = false) {
    selectedCategory = panels[index].id;
    renderCatalog();
    if (focus) tabs[index].focus();
    tabs[index].scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }

  document.querySelector(".catalog-tabs").setAttribute("role", "tablist");
  tabs.forEach((tab, index) => {
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panels[index].id);
    tab.addEventListener("click", (event) => {
      event.preventDefault();
      history.pushState(null, "", tab.hash);
      activateTab(index);
    });
    tab.addEventListener("keydown", (event) => {
      const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
        : event.key === "ArrowRight" ? (index + 1) % tabs.length
        : event.key === "ArrowLeft" ? (index + tabs.length - 1) % tabs.length : null;
      if (next === null) return;
      event.preventDefault();
      history.replaceState(null, "", tabs[next].hash);
      activateTab(next, true);
    });
  });

  /**
   * Restaura a categoria indicada pelo endereço.
   * @returns {void}
   */
  function restoreCategory() {
    const index = panels.findIndex((panel) => `#${panel.id}` === location.hash);
    activateTab(index < 0 ? 0 : index);
  }
  limparCardapio = () => {
    window.removeEventListener("hashchange", restoreCategory);
    window.removeEventListener("popstate", restoreCategory);
  };
  window.addEventListener("hashchange", restoreCategory);
  window.addEventListener("popstate", restoreCategory);
  search.addEventListener("input", renderCatalog);
  search.disabled = false;
  search.removeAttribute("aria-describedby");
  document.querySelector("[data-catalog-unavailable]").hidden = true;
  results.classList.add("visually-hidden");
  updateSelection();
  restoreCategory();
}

// Não usa preços locais como substitutos silenciosos quando a API falha.
// O usuário pode tentar novamente sem recarregar toda a página.
const aviso = document.querySelector("[data-catalog-unavailable]");
const tentarNovamente = document.querySelector("[data-retry-catalog]");
let carregando = false;
/**
 * @returns {Promise<void>}
 */
async function carregarCardapio() {
  if (carregando) return;
  carregando = true;
  const fromRetry = document.activeElement === tentarNovamente;
  aviso.hidden = false;
  aviso.textContent = "Carregando produtos…";
  tentarNovamente.hidden = true;
  document.querySelector("#categorias-cardapio").setAttribute("aria-busy", "true");
  try {
    const produtos = await carregarProdutos();
    iniciarCardapio(produtos);
    if (fromRetry) document.querySelector("#titulo-cardapio").focus();
  } catch {
    aviso.hidden = false;
    aviso.textContent = "Não foi possível carregar o cardápio. Verifique sua conexão e tente novamente.";
    tentarNovamente.hidden = false;
  } finally {
    carregando = false;
    document.querySelector("#categorias-cardapio").setAttribute("aria-busy", "false");
  }
}
tentarNovamente.addEventListener("click", carregarCardapio);
carregarCardapio();

// Um retorno pelo histórico deve consultar os preços atuais e reconstruir os eventos uma única vez.
window.addEventListener("pageshow", (event) => { if (event.persisted) carregarCardapio(); });
