// Coordena a tela. Preços, apresentação e regras permanecem em módulos separados.
import { readSelection, saveSelection } from "./selecao-pedido.js";
import { carregarProdutos, prepararCatalogo } from "./catalogo-remoto.js";
import { catalogImages } from "../config/cardapio.js";
import { filterProducts, normalizeSearch, startingPrice, prepareItem } from "./regras-cardapio.js";
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"), {
  destinations: {
    "Programa de Fidelidade": "programa-fidelidade.html",
    "Localização": "localizacao.html",
    "Área de Entrega": "area-de-entrega.html",
    "Termos de Uso": "termos-de-uso.html",
    "Política de Privacidade": "politica-de-privacidade.html",
  },
});

// Inicia os controles somente depois de receber os preços reais do banco.
function iniciarCardapio(products) {
  const catalog = prepararCatalogo(products, [...document.querySelectorAll("[data-category]")].map((lista) => lista.dataset.category));
  const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const money = (cents) => currency.format(cents / 100);
  const search = document.querySelector("#buscar-produto");
  const tabs = [...document.querySelectorAll(".catalog-tabs a")];
  const panels = [...document.querySelectorAll(".catalog-panel")];
  const results = document.querySelector("#resultado-produtos");
  const customization = document.querySelector("#personalizar-produto");
  const customizationForm = document.querySelector("#formulario-personalizacao");
  const review = document.querySelector("#revisar-pedido");
  const template = document.querySelector("#modelo-produto");
  const cards = new Map();
  let selectedCategory = panels[0].id;
  let currentProduct;
  let modalTrigger;
  let selection = readSelection(products);

  function quantityOf(id) {
    return selection.filter((item) => item.productId === id).reduce((sum, item) => sum + item.quantity, 0);
  }

  // Persiste apenas a seleção nesta aba, sem login, saldo fictício ou dados pessoais.
  function updateSelection() {
    saveSelection(selection);
    const count = selection.reduce((sum, item) => sum + item.quantity, 0);
    for (const product of catalog) {
      const card = cards.get(product.id);
      const quantity = quantityOf(product.id);
      card.querySelector("[data-product-quantity]").textContent = quantity;
      card.querySelector("[data-decrease]").disabled = quantity === 0;
      card.querySelector("[data-increase]").disabled = quantity >= 99 || startingPrice(product) === null;
    }
    for (const counter of document.querySelectorAll("[data-cart-count], [data-order-count]")) {
      counter.textContent = count;
      counter.hidden = count === 0;
    }
    document.querySelector("[data-order-bar]").hidden = count === 0;
    document.querySelector("[data-order-unit]").textContent = count === 1 ? "item" : "itens";
    const opener = document.querySelector("[data-open-cart]");
    opener.disabled = false;
    opener.setAttribute("aria-label", `Revisar pedido, ${count} itens`);
    opener.removeAttribute("aria-controls");
    opener.removeAttribute("aria-haspopup");
    document.querySelector("[data-close-order]").disabled = count === 0;
    if (review.open) renderReview();
  }

  function addProduct(product, choices = {}) {
    if (quantityOf(product.id) >= 99) return;
    const item = prepareItem(product, choices);
    const existing = selection.find((entry) => entry.productId === item.productId && !entry.notes && JSON.stringify(entry.selections) === JSON.stringify(item.selections));
    if (existing) existing.quantity += 1;
    else selection.push({ ...item, quantity: 1 });
    updateSelection();
  }

  // Remove a última variante adicionada, preservando as demais personalizações.
  function removeProduct(id) {
    const index = selection.findLastIndex((item) => item.productId === id);
    if (index < 0) return;
    if (selection[index].quantity > 1) selection[index].quantity -= 1;
    else selection.splice(index, 1);
    updateSelection();
  }

  function showDialog(dialog, trigger) {
    modalTrigger = trigger;
    dialog.showModal();
  }

  // O fechamento nativo devolve o foco; este retorno explícito também cobre botões
  // de remoção que podem desaparecer durante uma atualização da revisão.
  for (const dialog of [customization, review]) {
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

  function readChoices() {
    return Object.fromEntries(currentProduct.optionGroups.map((group) => [
      group.id,
      [...customizationForm.elements].filter((input) => input.name === group.id && input.checked && input.value).map((input) => input.value),
    ]));
  }

  function updateCustomizationPrice() {
    const display = document.querySelector("[data-customization-price]");
    try { display.textContent = `Valor por unidade: ${money(prepareItem(currentProduct, readChoices()).price)}`; }
    catch { display.textContent = `A partir de ${money(startingPrice(currentProduct))}. Complete as escolhas obrigatórias.`; }
  }

  function customizeProduct(product, trigger) {
    currentProduct = product;
    document.querySelector("#titulo-personalizacao").textContent = product.name;
    document.querySelector("[data-customization-error]").textContent = "";
    const groups = product.optionGroups.map((group) => {
      const fieldset = document.createElement("fieldset");
      const legend = document.createElement("legend");
      legend.textContent = `${group.name} — de ${group.minSelections} a ${group.maxSelections} escolha(s)`;
      fieldset.append(legend);
      for (const option of group.options) {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = group.maxSelections === 1 ? "radio" : "checkbox";
        input.name = group.id;
        input.value = option.id;
        input.disabled = !option.available;
        input.required = input.type === "radio" && group.minSelections > 0;
        // Grupos opcionais de escolha única também podem voltar ao estado sem escolha.
        label.append(input, document.createTextNode(`${option.name}${option.price ? ` (${group.replacesBasePrice ? "" : "+ "}${money(option.price)})` : ""}${option.available ? "" : " — indisponível"}`));
        fieldset.append(label);
      }
      if (group.maxSelections === 1 && group.minSelections === 0) {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "radio";
        input.name = group.id;
        input.value = "";
        input.checked = true;
        label.append(input, "Não selecionar");
        fieldset.append(label);
      }
      return fieldset;
    });
    document.querySelector("[data-option-groups]").replaceChildren(...groups);
    updateCustomizationPrice();
    showDialog(customization, trigger);
  }

  customizationForm.addEventListener("change", (event) => {
    const input = event.target;
    const group = currentProduct.optionGroups.find((group) => group.id === input.name);
    if (!group) return;
    const controls = [...customizationForm.elements].filter((control) => control.name === group.id);
    const chosen = group.options.find((option) => option.id === input.value);
    if (input.checked && chosen?.exclusive) controls.forEach((control) => { if (control !== input) control.checked = false; });
    else if (input.checked) controls.forEach((control) => { if (group.options.find((option) => option.id === control.value)?.exclusive) control.checked = false; });
    const error = document.querySelector("[data-customization-error]");
    error.textContent = "";
    if (controls.filter((control) => control.checked).length > group.maxSelections) {
      input.checked = false;
      error.textContent = `${group.name}: escolha até ${group.maxSelections} opções.`;
    }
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
    card.querySelector("[data-product-price]").textContent = price === null ? "Preço indisponível" : `${product.startingPrice ? "a partir de " : ""}${money(price)}`;
    card.querySelector("[data-product-unavailable]").hidden = price !== null;
    const image = card.querySelector("[data-product-image]");
    const asset = catalogImages[product.id];
    if (asset) image.src = new URL(asset.path, new URL("../config/cardapio.js", import.meta.url)).href;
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

  function renderReview() {
    const list = document.querySelector("[data-cart-items]");
    const focusedIndex = [...list.children].findIndex((row) => row.contains(document.activeElement));
    list.replaceChildren(...selection.map((item, index) => {
      const row = document.createElement("li");
      const product = products.find((product) => product.id === item.productId);
      const text = document.createElement("p");
      text.textContent = `${item.quantity} × ${product.name} — ${money(item.price * item.quantity)}`;
      const detail = document.createElement("p");
      detail.textContent = item.description;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Remover uma unidade";
      remove.setAttribute("aria-label", `Remover uma unidade de ${product.name}${item.description ? `, ${item.description}` : ""}`);
      remove.addEventListener("click", () => {
        if (item.quantity > 1) item.quantity -= 1;
        else selection.splice(index, 1);
        updateSelection();
      });
      row.append(text, detail, remove);
      return row;
    }));
    document.querySelector("[data-cart-total]").textContent = selection.length
      ? `Total dos produtos: ${money(selection.reduce((sum, item) => sum + item.price * item.quantity, 0))}. Não inclui entrega.`
      : "Sua seleção está vazia.";
    if (focusedIndex >= 0) {
      const target = list.children[Math.min(focusedIndex, list.children.length - 1)]?.querySelector("button") ?? review.querySelector("button");
      target.focus();
    }
  }

  for (const trigger of document.querySelectorAll("[data-open-cart], [data-close-order]")) {
    trigger.addEventListener("click", () => { location.href = new URL("../../pages/carrinho.html", import.meta.url).href; });
  }

  // Sem termo de busca, mostra somente a categoria ativa. A pesquisa percorre todas.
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

  function restoreCategory() {
    const index = panels.findIndex((panel) => `#${panel.id}` === location.hash);
    activateTab(index < 0 ? 0 : index);
  }
  window.addEventListener("hashchange", restoreCategory);
  window.addEventListener("popstate", restoreCategory);
  search.addEventListener("input", renderCatalog);
  search.disabled = false;
  search.removeAttribute("aria-describedby");
  document.querySelector("[data-catalog-unavailable]").hidden = true;
  results.classList.add("visually-hidden");
  updateSelection();
  restoreCategory();

  // Ao voltar pelo histórico, recupera alterações feitas na página de promoções.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    selection = readSelection(products);
    updateSelection();
  });

}

// Não usa preços locais como substitutos silenciosos quando a API falha.
// O usuário pode tentar novamente sem recarregar toda a página.
const aviso = document.querySelector("[data-catalog-unavailable]");
const tentarNovamente = document.querySelector("[data-retry-catalog]");
async function carregarCardapio() {
  aviso.hidden = false;
  aviso.textContent = "Carregando produtos…";
  tentarNovamente.hidden = true;
  document.querySelector("#categorias-cardapio").setAttribute("aria-busy", "true");
  try {
    const produtos = await carregarProdutos();
    iniciarCardapio(produtos);
  } catch {
    aviso.hidden = false;
    aviso.textContent = "Não foi possível carregar o cardápio. Verifique sua conexão e tente novamente.";
    tentarNovamente.hidden = false;
  } finally {
    document.querySelector("#categorias-cardapio").setAttribute("aria-busy", "false");
  }
}
tentarNovamente.addEventListener("click", carregarCardapio);
carregarCardapio();
