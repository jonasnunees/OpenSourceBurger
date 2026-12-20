/** @file Cartões e seleção de promoções. */
import { MAX_UNIDADES_PRODUTO } from "../config/limites-comerciais.js";
import { dinheiro } from "./formatacao.js";
import { setupBackToTop } from "./voltar-ao-topo.js";
import { condicaoPromocao } from "./regras-promocoes.js";
import { imagemProdutoValida } from "./regras-produtos.js";
import { carregarProdutos } from "./catalogo-remoto.js";
import { prepareItem } from "./regras-cardapio.js";
import { criarSelecao, suspenderResumo } from "./selecao-catalogo.js";
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"));

const list = document.querySelector("[data-promotions-list]");
const template = document.querySelector("#modelo-promocao");
const imageTemplate = document.querySelector("#modelo-imagem-promocao");
const offers = new WeakMap();
let selection;
let observer;
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const empty = document.querySelector("[data-promotions-empty]");
const status = document.querySelector("#aviso-promocoes");
const retry = document.querySelector("[data-promotions-retry]");
let loading = false;

/**
 * @param {HTMLButtonElement} button Botão da oferta.
 * @param {number} count Total da oferta no pedido.
 * @returns {void}
 */
function updateButton(button, count) {
  button.disabled = count >= MAX_UNIDADES_PRODUTO;
  button.textContent = button.disabled
    ? `Limite de ${MAX_UNIDADES_PRODUTO} unidades atingido`
    : "Adicionar ao pedido";
}

list.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  const offer = offers.get(button);
  if (!offer || button.disabled) return;
  const { product, feedback } = offer;
  try {
    selection.adicionar(product, feedback);
    updateButton(button, selection.quantidade(product.id));
  } catch (error) {
    feedback.textContent = error.message;
  }
});

/**
 * @param {Object} product Oferta original da API, com modalidades e preço.
 * @param {boolean} first Prioriza a primeira imagem.
 * @returns {HTMLElement} Cartão pronto para inserção.
 */
function createPromotion(product, first) {
  const card = template.content.firstElementChild.cloneNode(true);
  const title = card.querySelector("[data-promotion-title]");
  title.id = `titulo-${product.id}`;
  title.textContent = product.name;
  card.querySelector("article").setAttribute("aria-labelledby", title.id);
  card.querySelector("[data-promotion-condition]").textContent = condicaoPromocao(product.modalidades);
  card.querySelector("[data-promotion-detail]").textContent = product.description;

  // Cada oferta usa uma fotografia própria, sem ampliar ou recortar um painel.
  const figure = card.querySelector("[data-promotion-figure]");
  const image = imageTemplate.content.firstElementChild.cloneNode(true);
  if (product.imageUrl && imagemProdutoValida(product.imageUrl)) image.src = product.imageUrl;
  else {
    image.hidden = true;
    figure.textContent = "Imagem indisponível";
  }
  if (first) {
    image.loading = "eager";
    image.fetchPriority = "high";
  }
  // O título adjacente já identifica a oferta para quem usa leitor de tela.
  image.addEventListener(
    "error",
    () => {
      figure.textContent = "Imagem indisponível";
    },
    { once: true },
  );
  figure.append(image);

  const button = card.querySelector("[data-promotion-add]");
  button.setAttribute("aria-label", `Adicionar ${product.name} ao pedido`);
  try {
    const item = prepareItem(product);
    card.querySelector("[data-promotion-price]").textContent = dinheiro(item.price);
    const feedback = card.querySelector("[data-promotion-feedback]");
    updateButton(button, selection.quantidade(product.id));
    offers.set(button, { product, feedback });
  } catch {
    card.querySelector("[data-promotion-price]").textContent = "Preço indisponível";
    button.disabled = true;
    button.textContent = "Promoção indisponível";
  }

  return card;
}

/**
 * A exclusão da pizza vale apenas para a vitrine de promoções.
 * @param {Object[]} products Produtos disponíveis.
 * @returns {void}
 */
function renderPromotions(products) {
  const fragment = document.createDocumentFragment();
  for (const product of products) {
    if (product.categoryId !== "promotions" || product.id === "promo_5") continue;
    fragment.append(createPromotion(product, !fragment.childElementCount));
  }
  list.replaceChildren(fragment);
  empty.hidden = list.childElementCount > 0;
  enableScrollReveal();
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
  observer?.disconnect();
  suspenderResumo();
  empty.hidden = true;
  list.setAttribute("aria-busy", "true");
  try {
    const products = await carregarProdutos();
    selection = criarSelecao(products);
    renderPromotions(products);
    status.hidden = true;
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
window.addEventListener("pageshow", (event) => {
  if (event.persisted) load();
});

/**
 * Observa a entrada de cada cartão sem executar código a cada movimento de rolagem.
 * Os mesmos limites da branch principal iniciam o efeito quando 15% do cartão
 * entram na área visível, descontando 50px da parte inferior da tela.
 * @returns {void}
 */
function enableScrollReveal() {
  if (!("IntersectionObserver" in window)) return;
  if (motion.matches || list.childElementCount < 2) return;
  observer = new IntersectionObserver(
    (entries, current) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || motion.matches) continue;
        entry.target.classList.add("is-revealed");
        // Cada cartão anima uma única vez, mesmo que o usuário volte a rolar para cima.
        current.unobserve(entry.target);
      }
    },
    { threshold: 0.15, rootMargin: "0px 0px -50px 0px" },
  );

  const cards = [...list.querySelectorAll(".promotion-card")];
  for (const [index, card] of cards.entries()) {
    if (index === 0) continue;
    card.classList.add("promotion-reveal");
    observer.observe(card);
  }
}

motion.addEventListener("change", (event) => {
  if (!event.matches) return;
  observer?.disconnect();
  for (const card of list.querySelectorAll(".promotion-reveal")) card.classList.remove("promotion-reveal");
});

load();

// Reutiliza a rolagem suave e devolve o foco ao título desta página.
setupBackToTop({ targetSelector: "#titulo-promocoes" });
