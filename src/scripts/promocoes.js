/** @file Cartões e seleção de promoções. */
import { MAX_UNIDADES_PRODUTO } from "../config/limites-comerciais.js";
import { dinheiro } from "./formatacao.js";
import { setupBackToTop } from "./voltar-ao-topo.js";
import { condicaoPromocao } from './regras-promocoes.js';
import { imagemProdutoValida } from './regras-produtos.js';
import { carregarProdutos } from "./catalogo-remoto.js";
import { prepareItem } from "./regras-cardapio.js";
import { quantityOf, readSelection, saveSelection } from "./selecao-pedido.js";
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"));

const list = document.querySelector("[data-promotions-list]");
const template = document.querySelector("#modelo-promocao");
const imageTemplate = document.querySelector("#modelo-imagem-promocao");
const buttons = new Map();
let selection = [];
let products = [];
let loading = false;
const status = document.querySelector("#aviso-promocoes");
const retry = document.querySelector("[data-promotions-retry]");

/**
 * Mantém os dois acessos ao carrinho sincronizados com toda a seleção.
 * @returns {void}
 */
function updateOrderSummary() {
  const count = selection.reduce((sum, item) => sum + item.quantity, 0);
  const unit = count === 1 ? "item" : "itens";
  for (const counter of document.querySelectorAll("[data-cart-count], [data-order-count]")) {
    counter.textContent = count;
    counter.hidden = count === 0;
  }
  document.querySelector("[data-order-unit]").textContent = unit;
  document.querySelector("[data-order-bar]").hidden = count === 0;
  document.body.classList.toggle("has-order-summary", count > 0);
  document.querySelector("[data-open-cart]").disabled = false;
  document.querySelector("[data-open-cart]").setAttribute("aria-label", `Revisar pedido, ${count} ${unit}`);
  document.querySelector("[data-close-order]").disabled = count === 0;
}
for (const trigger of document.querySelectorAll("[data-open-cart], [data-close-order]")) {
  trigger.addEventListener("click", () => { location.href = new URL("../../pages/carrinho.html", import.meta.url).href; });
}

/**
 * Aplica o limite por produto aos botões das promoções.
 * @returns {void}
 */
function updateButtons() {
  for (const [id, button] of buttons) {
    button.disabled = quantityOf(selection, id) >= MAX_UNIDADES_PRODUTO;
    button.textContent = button.disabled ? `Limite de ${MAX_UNIDADES_PRODUTO} unidades atingido` : "Adicionar ao pedido";
  }
}

/**
 * O clique altera apenas a seleção local. Não envia nem confirma pedidos.
 * @param {Object} product Produto atual.
 * @param {HTMLElement} feedback Área de avisos.
 * @returns {void}
 */
function addPromotion(product, feedback) {
  try {
    const prepared = prepareItem(product);
    if (quantityOf(selection, product.id) >= MAX_UNIDADES_PRODUTO) return;
    const existing = selection.find((item) => item.productId === product.id && !item.notes && JSON.stringify(item.selections) === JSON.stringify(prepared.selections));
    if (existing) existing.quantity += 1;
    else selection.push({ ...prepared, quantity: 1 });
    const persisted = saveSelection(selection);
    feedback.textContent = persisted ? "" : "Não foi possível salvar a seleção. Ao sair desta página, os itens adicionados aqui podem ser perdidos.";
    document.querySelector("[data-selection-feedback]").textContent = `${product.name} adicionado ao carrinho.`;
    updateOrderSummary();
    updateButtons();
  } catch (error) {
    feedback.textContent = error.message;
  }
}

/**
 * A seleção só é lida após o catálogo remoto; falhas preservam o armazenamento.
 * @returns {Promise<void>}
 */
async function load() {
  if (loading) return;
  loading = true;
  const fromRetry = document.activeElement === retry;
  status.hidden = false;
  status.textContent = "Carregando promoções.";
  retry.hidden = true;
  list.replaceChildren();
  buttons.clear();
  document.querySelector("[data-promotions-empty]").hidden = true;
  list.setAttribute("aria-busy", "true");
  try {
    products = await carregarProdutos();
    selection = readSelection(products);
    const promotions=products.filter(p=>p.categoryId==='promotions' && p.id!=='promo_5').map(p=>({id:p.id,title:p.name,detail:p.description,image:p.imageUrl,condition:condicaoPromocao(p.modalidades)}));
    for (const offer of promotions) {
      const product = products.find((item) => item.id === offer.id);
      if (!product) continue;
      const card = template.content.firstElementChild.cloneNode(true);
      const title = card.querySelector("[data-promotion-title]");
      title.id = `titulo-${offer.id}`;
      title.textContent = offer.title;
      card.querySelector("article").setAttribute("aria-labelledby", title.id);
      card.querySelector("[data-promotion-condition]").textContent = offer.condition;
      card.querySelector("[data-promotion-detail]").textContent = offer.detail;

      // Cada oferta usa uma fotografia própria, sem ampliar ou recortar um painel.
      const figure = card.querySelector("[data-promotion-figure]");
      const image = imageTemplate.content.firstElementChild.cloneNode(true);
      if(offer.image && imagemProdutoValida(offer.image))image.src = offer.image;
      else {image.hidden=true;figure.textContent='Imagem indisponível';}
      if (list.children.length === 0) { image.loading = "eager"; image.fetchPriority = "high"; }
      // O título adjacente já identifica a oferta para quem usa leitor de tela.
      image.addEventListener("error", () => { figure.textContent = "Imagem indisponível"; }, { once: true });
      figure.append(image);

      const button = card.querySelector("[data-promotion-add]");
      button.setAttribute("aria-label", `Adicionar ${offer.title} ao pedido`);
      try {
        const item = prepareItem(product);
        card.querySelector("[data-promotion-price]").textContent = dinheiro(item.price);
        const feedback = card.querySelector("[data-promotion-feedback]");
        button.addEventListener("click", () => addPromotion(product, feedback));
        buttons.set(product.id, button);
      } catch {
        card.querySelector("[data-promotion-price]").textContent = "Preço indisponível";
        button.textContent = "Promoção indisponível";
      }
      list.append(card);
    }

    status.hidden = true;
    document.querySelector("[data-promotions-empty]").hidden = list.children.length !== 0;
    updateButtons();

    enableScrollReveal();
    if (fromRetry) document.querySelector("#titulo-promocoes").focus();
  } catch {
    list.replaceChildren();
    status.textContent = "Não foi possível carregar as promoções. Sua seleção foi preservada.";
    retry.hidden = false;
  } finally {
    loading = false;
    list.setAttribute("aria-busy", "false");
  }
}
retry.addEventListener("click", load);
window.addEventListener("pageshow", (event) => { if (event.persisted) load(); });

/**
 * Observa a entrada de cada cartão sem executar código a cada movimento de rolagem.
 * Os mesmos limites da branch principal iniciam o efeito quando 15% do cartão
 * entram na área visível, descontando 50px da parte inferior da tela.
 * @returns {void}
 */
function enableScrollReveal() {
  if (!("IntersectionObserver" in window)) return;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches) return;
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-revealed");
      // Cada cartão anima uma única vez, mesmo que o usuário volte a rolar para cima.
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.15, rootMargin: "0px 0px -50px 0px" });

  const cards = [...list.querySelectorAll(".promotion-card")];
  for (const [index, card] of cards.entries()) {
    if (index === 0) continue;
    card.classList.add("promotion-reveal");
    observer.observe(card);
  }

  // Se a preferência mudar durante a visita, interrompe também as animações pendentes.
  reducedMotion.addEventListener("change", (event) => {
    if (!event.matches) return;
    observer.disconnect();
    cards.forEach((card) => card.classList.remove("promotion-reveal"));
  });
}

load();

// Reutiliza a rolagem suave e devolve o foco ao título desta página.
setupBackToTop({ targetSelector: "#titulo-promocoes" });
