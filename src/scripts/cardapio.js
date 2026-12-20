/** @file Navegação e seleção de produtos do cardápio. */
import { MAX_UNIDADES_PRODUTO } from "../config/limites-comerciais.js";
import { dinheiro } from "./formatacao.js";
import { criarGruposOpcoes, ajustarEscolha } from "./opcoes-produto.js";
// Coordena a tela. Preços, apresentação e regras permanecem em módulos separados.
import { criarSelecao, suspenderResumo } from "./selecao-catalogo.js";
import { carregarProdutos, prepararCatalogo } from "./catalogo-remoto.js";
import { catalogImages } from "../config/cardapio.js";
import { imagemPublicaProdutoValida } from "./regras-produtos.js";
import { filterProducts, normalizeSearch, startingPrice, prepareItem } from "./regras-cardapio.js";
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"));

const imageBase = new URL("../config/cardapio.js", import.meta.url);
const content = document.querySelector("#categorias-cardapio");
const tabList = document.querySelector(".catalog-tabs");
const empty = document.querySelector("[data-empty-results]");
const feedback = document.querySelector("[data-storage-feedback]");
const search = document.querySelector("#buscar-produto");
const tabs = [...document.querySelectorAll(".catalog-tabs a")];
const panels = [...document.querySelectorAll(".catalog-panel")];
const results = document.querySelector("#resultado-produtos");
const customization = document.querySelector("#personalizar-produto");
const customizationForm = document.querySelector("#formulario-personalizacao");
const template = document.querySelector("#modelo-produto");

const categories = new Map(
  panels.map((panel) => {
    const list = panel.querySelector("[data-category]");
    return [list.dataset.category, { panel, list, heading: panel.querySelector("h2") }];
  }),
);
let events;

/**
 * @param {Object} product Produto disponível na categoria.
 * @param {boolean} first Prioriza a primeira imagem.
 * @returns {Object} Cartão e controles reutilizados nas mudanças de quantidade.
 */
function createCard(product, first) {
  const card = template.content.firstElementChild.cloneNode(true);
  card.querySelector("[data-product-name]").textContent = product.name;
  card.querySelector("[data-product-description]").textContent = product.description;
  const price = startingPrice(product);
  card.querySelector("[data-product-price]").textContent =
    price === null
      ? "Preço indisponível"
      : `${product.startingPrice ? "a partir de " : ""}${dinheiro(price)}`;
  card.querySelector("[data-product-unavailable]").hidden = price !== null;
  const image = card.querySelector("[data-product-image]");
  const asset = product.imageUrl === undefined ? catalogImages[product.id] : null;
  if (first) {
    image.loading = "eager";
    image.fetchPriority = "high";
  }
  /** @returns {void} */
  function showMissingImage() {
    image.hidden = true;
    const notice = document.createElement("span");
    notice.className = "catalog-image-unavailable";
    notice.textContent = "Imagem indisponível";
    image.parentElement.append(notice);
  }
  if (product.imageUrl && imagemPublicaProdutoValida(product.imageUrl)) image.src = product.imageUrl;
  else if (asset) image.src = new URL(asset.path, imageBase).href;
  else showMissingImage();
  if (!image.hidden) image.addEventListener("error", showMissingImage, { once: true });
  card.querySelector(".catalog-quantity").setAttribute("aria-label", `Quantidade de ${product.name}`);
  const increase = card.querySelector("[data-increase]");
  increase.setAttribute("aria-label", `Adicionar uma unidade de ${product.name}`);
  const decrease = card.querySelector("[data-decrease]");
  decrease.setAttribute("aria-label", `Remover uma unidade de ${product.name}`);

  return {
    card,
    product,
    increase,
    decrease,
    price,
    quantity: card.querySelector("[data-product-quantity]"),
  };
}

/**
 * @param {Object[]} products Catálogo completo para restaurar o pedido.
 * @param {Object[]} catalog Produtos das categorias presentes no cardápio.
 * @returns {void}
 */
function iniciarCardapio(products, catalog) {
  events = new AbortController();
  const { signal } = events;
  const selection = criarSelecao(products);

  const byButton = new WeakMap();

  /**
   * @param {Object} controls Referências do produto alterado.
   * @returns {void}
   */
  function updateQuantity({ product, price, quantity, increase, decrease }) {
    const count = selection.quantidade(product.id);
    quantity.textContent = count;
    decrease.disabled = count === 0;
    increase.disabled = count >= MAX_UNIDADES_PRODUTO || price === null;
  }

  const customizeProduct = setupCustomization(signal, (trigger, choices) => {
    const controls = byButton.get(trigger);
    selection.adicionar(controls.product, feedback, choices);
    updateQuantity(controls);
  });
  // Agrupa fora do DOM. A busca apenas alterna a visibilidade dos cartões já montados.
  for (const category of categories.values()) {
    category.fragment = document.createDocumentFragment();
  }
  for (const product of catalog) {
    const controls = createCard(product, product === catalog[0]);

    byButton.set(controls.increase, controls);
    byButton.set(controls.decrease, controls);
    updateQuantity(controls);
    const category = categories.get(product.categoryId);
    category.items.push(controls);
    category.fragment.append(controls.card);
  }
  for (const { list, fragment } of categories.values()) list.replaceChildren(fragment);

  content.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest("button");
      const controls = byButton.get(button);
      if (!controls || button.disabled) return;
      const { product, decrease } = controls;
      if (button === decrease) selection.remover(product.id, feedback);
      else if (product.optionGroups.length) return customizeProduct(product, button);
      else selection.adicionar(product, feedback);
      updateQuantity(controls);
    },
    { signal },
  );

  setupNavigation(catalog, signal);
}
/**
 * @param {AbortSignal} signal Encerra os eventos ao revalidar o catálogo.
 * @param {Function} confirm Adiciona a variante validada e atualiza o cartão.
 * @returns {Function} Abre a personalização do cartão acionado.
 */
function setupCustomization(signal, confirm) {
  let currentProduct;
  let modalTrigger;
  const dialog = customization;
  const errorLabel = document.querySelector("[data-customization-error]");
  const display = document.querySelector("[data-customization-price]");
  // Devolve o foco ao botão que abriu a personalização.

  dialog.addEventListener(
    "close",
    () => {
      if (modalTrigger?.isConnected && !modalTrigger.closest("[hidden]")) modalTrigger.focus();
      else document.querySelector("[data-open-cart]").focus();
    },
    { signal },
  );
  dialog.addEventListener(
    "click",
    (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      )
        dialog.close();
    },
    { signal },
  );

  /**
   * @returns {Record<string,string[]>} Escolhas por grupo.
   */
  function readChoices() {
    const data = new FormData(customizationForm);
    return Object.fromEntries(
      currentProduct.optionGroups.map((group) => [group.id, data.getAll(group.id).filter(Boolean)]),
    );
  }

  /**
   * Exibe o preço da combinação ou o valor inicial enquanto faltam escolhas.
   * @returns {void}
   */
  function updateCustomizationPrice() {
    try {
      display.textContent = `Valor por unidade: ${dinheiro(prepareItem(currentProduct, readChoices()).price)}`;
    } catch {
      display.textContent = `A partir de ${dinheiro(startingPrice(currentProduct))}. Complete as escolhas obrigatórias.`;
    }
  }

  /**
   * @param {Object} product Produto atual.
   * @param {HTMLElement} trigger Controle de abertura.
   * @returns {void}
   */
  function customizeProduct(product, trigger) {
    currentProduct = product;
    document.querySelector("#titulo-personalizacao").textContent = product.name;
    errorLabel.textContent = "";
    document.querySelector("[data-option-groups]").replaceChildren(...criarGruposOpcoes(product));
    updateCustomizationPrice();
    modalTrigger = trigger;
    dialog.showModal();
  }

  customizationForm.addEventListener(
    "change",
    (event) => {
      errorLabel.textContent = ajustarEscolha(currentProduct, customizationForm, event.target);
      updateCustomizationPrice();
    },
    { signal },
  );

  customizationForm.addEventListener(
    "submit",
    (event) => {
      event.preventDefault();
      try {
        confirm(modalTrigger, readChoices());
        customization.close();
      } catch (error) {
        errorLabel.textContent = error.message;
      }
    },
    { signal },
  );

  return customizeProduct;
}

/**
 * @param {Object[]} catalog Produtos das categorias visíveis.
 * @param {AbortSignal} signal Ciclo atual das abas e da busca.
 * @returns {void}
 */
function setupNavigation(catalog, signal) {
  let selectedCategory = panels[0].id;
  /** @returns {void} */
  function renderCatalog() {
    const searching = Boolean(normalizeSearch(search.value));
    const matching = searching ? new Set(filterProducts(catalog, search.value)) : null;
    let count = 0;
    for (const { panel, heading, items } of categories.values()) {
      let panelCount = 0;
      for (const { product, card } of items) {
        const visible = searching ? matching.has(product) : panel.id === selectedCategory;
        const hidden = !visible;
        if (card.hidden !== hidden) card.hidden = hidden;
        if (visible) panelCount++;
      }
      panel.hidden = searching ? panelCount === 0 : panel.id !== selectedCategory;
      heading.classList.toggle("visually-hidden", !searching);
      count += panelCount;
      // Resultados globais são seções comuns, sem painéis de abas escondidos do controle.
      if (searching) panel.removeAttribute("role");
      else panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", searching ? heading.id : `aba-${panel.id}`);
    }
    tabList.hidden = searching;
    empty.hidden = count !== 0;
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

  tabList.setAttribute("role", "tablist");
  tabs.forEach((tab, index) => {
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panels[index].id);
    tab.addEventListener(
      "click",
      (event) => {
        event.preventDefault();
        history.pushState(null, "", tab.hash);
        activateTab(index);
      },
      { signal },
    );
    tab.addEventListener(
      "keydown",
      (event) => {
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? tabs.length - 1
              : event.key === "ArrowRight"
                ? (index + 1) % tabs.length
                : event.key === "ArrowLeft"
                  ? (index + tabs.length - 1) % tabs.length
                  : null;
        if (next === null) return;
        event.preventDefault();
        history.replaceState(null, "", tabs[next].hash);
        activateTab(next, true);
      },
      { signal },
    );
  });

  /**
   * Restaura a categoria indicada pelo endereço.
   * @returns {void}
   */
  function restoreCategory() {
    const index = panels.findIndex((panel) => `#${panel.id}` === location.hash);
    activateTab(index < 0 ? 0 : index);
  }
  window.addEventListener("hashchange", restoreCategory, { signal });
  window.addEventListener("popstate", restoreCategory, { signal });
  search.addEventListener("input", renderCatalog, { signal });
  tabList.inert = false;
  search.disabled = false;
  search.removeAttribute("aria-describedby");
  aviso.hidden = true;
  results.classList.add("visually-hidden");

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
  events?.abort();
  customization.close();
  search.disabled = true;
  tabList.inert = true;
  empty.hidden = true;
  results.textContent = "";
  suspenderResumo();
  for (const category of categories.values()) {
    category.items = [];
    category.list.replaceChildren();
  }
  const fromRetry = document.activeElement === tentarNovamente;
  aviso.hidden = false;
  aviso.textContent = "Carregando produtos…";
  tentarNovamente.hidden = true;
  content.setAttribute("aria-busy", "true");
  try {
    const produtos = await carregarProdutos();
    const catalog = prepararCatalogo(produtos, [...categories.keys()]);
    if (catalog.length) iniciarCardapio(produtos, catalog);
    else {
      criarSelecao(produtos);
      tabList.hidden = true;
      aviso.textContent = "Nenhum produto disponível no momento.";
    }
    if (fromRetry) document.querySelector("#titulo-cardapio").focus();
  } catch {
    aviso.hidden = false;
    aviso.textContent = "Não foi possível carregar o cardápio. Verifique sua conexão e tente novamente.";
    tentarNovamente.hidden = false;
  } finally {
    carregando = false;
    content.setAttribute("aria-busy", "false");
  }
}
tentarNovamente.addEventListener("click", carregarCardapio);
carregarCardapio();

// Um retorno pelo histórico deve consultar os preços atuais e reconstruir os eventos uma única vez.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) carregarCardapio();
});
