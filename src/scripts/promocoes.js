// Coordena os cartões; dados comerciais e armazenamento permanecem em módulos próprios.
import { setupBackToTop } from "./voltar-ao-topo.js";
import { promotions } from "../config/promocoes.js";
import { products } from "../config/produtos.js";
import { prepareItem } from "./regras-cardapio.js";
import { readSelection, saveSelection } from "./selecao-pedido.js";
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

const list = document.querySelector("[data-promotions-list]");
const template = document.querySelector("#modelo-promocao");
const imageTemplate = document.querySelector("#modelo-imagem-promocao");
const feedback = document.querySelector("[data-promotion-feedback]");
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const buttons = new Map();
let selection = readSelection();

function quantityOf(id) {
  return selection.filter((item) => item.productId === id).reduce((sum, item) => sum + item.quantity, 0);
}

function updateButtons() {
  for (const [id, button] of buttons) {
    button.disabled = quantityOf(id) >= 99;
    button.textContent = button.disabled ? "Limite de 99 unidades atingido" : "Adicionar ao pedido";
  }
}

// O clique altera apenas a seleção local. Não envia nem confirma pedidos.
function addPromotion(product) {
  try {
    const prepared = prepareItem(product);
    if (quantityOf(product.id) >= 99) return;
    const existing = selection.find((item) => item.productId === product.id && !item.notes);
    if (existing) existing.quantity += 1;
    else selection.push({ ...prepared, quantity: 1 });
    const persisted = saveSelection(selection);
    feedback.textContent = `${product.name} adicionado à seleção (${quantityOf(product.id)} unidade(s)). `
      + (persisted ? "Acesse o cardápio para revisar o pedido." : "Não foi possível salvar a seleção. Ao sair desta página, os itens adicionados aqui podem ser perdidos.");
    updateButtons();
  } catch (error) {
    feedback.textContent = error.message;
  }
}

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
  image.src = offer.image;
  // O título adjacente já identifica a oferta para quem usa leitor de tela.
  image.addEventListener("error", () => { figure.textContent = "Imagem indisponível"; }, { once: true });
  figure.append(image);

  const button = card.querySelector("[data-promotion-add]");
  button.setAttribute("aria-label", `Adicionar ${offer.title} ao pedido`);
  try {
    const item = prepareItem(product);
    card.querySelector("[data-promotion-price]").textContent = currency.format(item.price / 100);
    button.addEventListener("click", () => addPromotion(product));
    buttons.set(product.id, button);
  } catch {
    card.querySelector("[data-promotion-price]").textContent = "Preço indisponível";
    button.textContent = "Promoção indisponível";
  }
  list.append(card);
}

document.querySelector("#aviso-promocoes").hidden = true;
document.querySelector("[data-promotions-empty]").hidden = list.children.length !== 0;
updateButtons();

// Restaura a seleção ao retornar pelo histórico, inclusive após remover itens no cardápio.
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  selection = readSelection();
  feedback.textContent = "";
  updateButtons();
});

// Observa a entrada de cada cartão sem executar código a cada movimento de rolagem.
// Os mesmos limites da branch principal iniciam o efeito quando 15% do cartão
// entram na área visível, descontando 50px da parte inferior da tela.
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

enableScrollReveal();

// Reutiliza a rolagem suave e devolve o foco ao título desta página.
setupBackToTop({ targetSelector: "#titulo-promocoes" });
