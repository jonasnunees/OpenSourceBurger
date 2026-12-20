/** @file Monta a navegação com texto simples e ícones locais. */
import { observarSessao, verificarSessao, urlLogin } from "../scripts/sessao.js";
import { avisarLojaFechada } from "../scripts/aviso-loja-fechada.js";
import { whatsappOrderUrl } from "../config/estabelecimento.js";
// Cada item contém o texto do link e as coordenadas do desenho SVG usado como ícone.
const items = [
  ["Cardápio", "M3 5l7-2 4 2 7-2v16l-7 2-4-2-7 2z M10 3v16 M14 5v16"],
  ["Promoções", "m12 3 3 6 6 1-4.5 4.5 1 6.5-5.5-3-5.5 3 1-6.5L3 10l6-1z"],
  ["Meu Carrinho", "M2 3h3l3 13h11l3-10H6 M10 21h.01 M18 21h.01"],
  ["Meus Pedidos", "M12 7v5H8 M22 12a10 10 0 1 1-10-10 10 10 0 0 1 10 10"],
  ["Meus Cupons", "M4 4h16v5a3 3 0 0 0 0 6v5H4v-5a3 3 0 0 0 0-6z M12 4v3 M12 10v4 M12 17v3"],
  ["Minha Conta", "M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M5 22v-4a7 7 0 0 1 14 0v4"],
  [
    "Programa de Fidelidade",
    "M3 9h18v4H3z M5 13v9h14v-9 M12 9v13 M12 9C2 9 5 0 9 4z M12 9c10 0 7-9 3-5z",
  ],
  ["Localização", "M12 22s8-8 8-13a8 8 0 0 0-16 0c0 5 8 13 8 13z M9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0"],
  ["Área de Entrega", "M12 2a10 10 0 1 1-.01 0"],
  ["Pedir pelo WhatsApp", "M4 18 2 22l5-1a10 10 0 1 0-3-3 M8 12h.01 M12 12h.01 M16 12h.01"],
];

// Cada atalho preserva o destino; somente a sessão conferida libera o acesso direto.
const paginasPessoais = {
  "Minha Conta": "minha-conta",
  "Meus Cupons": "meus-cupons",
  "Meus Pedidos": "meus-pedidos",
};
/** @param {Object} destinations Destinos opcionais.
 * @returns {Object} Links públicos e acessos iniciais de visitante.
 */
function criarDestinos(destinations) {
  destinations = {
    ...Object.fromEntries(
      Object.entries({
        "Programa de Fidelidade": "programa-fidelidade.html",
        Localização: "localizacao.html",
        "Área de Entrega": "area-de-entrega.html",
        "Termos de Uso": "termos-de-uso.html",
        "Política de Privacidade": "politica-de-privacidade.html",
      }).map(([label, page]) => [label, new URL(`../../pages/${page}`, import.meta.url).href]),
    ),
    ...destinations,
    "Meu Carrinho": new URL("../../pages/carrinho.html", import.meta.url).href,
    Promoções: new URL("../../pages/promocoes.html", import.meta.url).href,
    Cardápio: new URL("../../pages/cardapio.html", import.meta.url).href,
    "Pedir pelo WhatsApp": whatsappOrderUrl,
  };
  for (const label of Object.keys(paginasPessoais))
    destinations[label] = urlLogin(`/pages/${paginasPessoais[label]}.html`);
  return destinations;
}

/** @returns {HTMLButtonElement} Controle de abertura. */
function criarBotao() {
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "navigation-trigger";
  trigger.setAttribute("aria-label", "Abrir menu de navegação");
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  trigger.append(criarIcone("M3 6h18 M3 12h18 M3 18h18"));

  return trigger;
}
/** @returns {HTMLElement} Cabeçalho com retorno e fechamento nativo. */
function criarCabecalho() {
  const header = document.createElement("div");
  header.className = "navigation-header";
  const homeLink = document.createElement("a");
  homeLink.className = "navigation-home";
  // Resolve o caminho a partir deste módulo para funcionar também em páginas dentro de subpastas.
  homeLink.href = new URL("../../index.html", import.meta.url).href;
  homeLink.setAttribute("aria-label", "Open Source Burger - Página inicial");
  const logo = document.createElement("img");
  logo.src = new URL("../assets/images/logo.webp", import.meta.url).href;
  logo.alt = "Open Source Burger";
  const form = document.createElement("form");
  // Um formulário com method dialog fecha o diálogo ao enviar, sem fazer requisição ao servidor.
  form.method = "dialog";
  const close = document.createElement("button");
  close.type = "submit";
  close.className = "navigation-close";
  close.setAttribute("aria-label", "Fechar menu de navegação");
  close.autofocus = true;
  close.textContent = "×";
  form.append(close);
  homeLink.append(logo);
  header.append(homeLink, form);

  return header;
}
/** @param {Object} destinations Links configurados.
 * @param {Map<HTMLAnchorElement,string>} pessoais Atalhos que dependem da sessão.
 * @returns {HTMLElement} Lista principal.
 */
function criarLista(destinations, pessoais) {
  const nav = document.createElement("nav");
  nav.setAttribute("aria-label", "Navegação principal");
  const list = document.createElement("ul");
  for (const [label, path] of items) {
    const row = document.createElement("li");
    const link = createLink(label, destinations[label], "navigation-link");
    const icon = criarIcone(path);
    if (label === "Área de Entrega") icon.classList.add("navigation-area-icon");
    link.prepend(icon);
    row.append(link);
    list.append(row);

    if (paginasPessoais[label]) pessoais.set(link, `/pages/${paginasPessoais[label]}.html`);
  }
  nav.append(list);
  return nav;
}
/** @param {Map<HTMLAnchorElement,string>} pessoais Links já montados.
 * @param {Object} estado Última resposta da sessão.
 * @returns {void}
 */
function atualizarAtalhos(pessoais, estado) {
  // Atualizar no lugar preserva o foco e a estrutura do diálogo durante a revalidação.
  const autenticado = estado.tipo === "autenticado";
  for (const [link, destino] of pessoais) {
    link.href = autenticado ? destino : urlLogin(destino);
    if (autenticado && location.pathname === destino) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
}
/** @param {HTMLButtonElement} trigger Controle do menu.
 * @param {HTMLDialogElement} dialog Painel nativo.
 * @returns {void}
 */
function conectarMenu(trigger, dialog) {
  trigger.addEventListener("click", () => {
    if (dialog.open) return;
    void verificarSessao();
    dialog.showModal();
    trigger.setAttribute("aria-expanded", "true");
  });
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    // Compara o clique com os limites do painel para fechar apenas quando o usuário clicar no fundo externo.
    const bounds = dialog.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    )
      dialog.close();
  });
  dialog.addEventListener("close", () => {
    trigger.setAttribute("aria-expanded", "false");
    trigger.focus();
  });
}

/**
 * @param {string} path Traçado definido neste módulo, sem interpretar HTML.
 * @returns {SVGElement} Ícone decorativo.
 */
function criarIcone(path) {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS(icon.namespaceURI, "path");
  shape.setAttribute("d", path);
  icon.append(shape);
  return icon;
}

/**
 * @param {string} label Nome do link.
 * @param {string} href Destino configurado.
 * @param {string} className Classe de apresentação.
 * @returns {HTMLAnchorElement} Atalho do menu.
 */
function createLink(label, href, className) {
  const link = document.createElement("a");
  link.className = className;
  let destino;
  try {
    if (href) destino = new URL(href, location.href);
  } catch {
    /* Um destino inválido mantém o atalho desativado. */
  }
  if (
    destino &&
    (destino.origin === location.origin || destino.href === whatsappOrderUrl) &&
    ["http:", "https:"].includes(destino.protocol)
  ) {
    link.href = destino.href;
    // Os três atalhos levam ao login, mas não representam a página pessoal atualmente aberta.
    if (!paginasPessoais[label] && destino.href === location.href)
      link.setAttribute("aria-current", "page");
  } else {
    link.setAttribute("role", "link");
    link.setAttribute("aria-disabled", "true");
    link.title = "Em breve";
  }
  link.textContent = label;
  return link;
}

/** Monta uma única instância por contêiner.
 * @param {?Element} container Área do menu.
 * @param {Object} [opcoes] Destinos opcionais.
 * @returns {void}
 */
export function mountNavigation(container, { destinations = {} } = {}) {
  if (!container || container.querySelector(".navigation-trigger")) return;
  if (document.querySelector("[data-open-hours]")) void avisarLojaFechada();
  destinations = criarDestinos(destinations);
  const trigger = criarBotao();
  const pessoais = new Map();
  // O diálogo nativo mantém o foco dentro do menu aberto e permite fechar com Esc.
  const dialog = document.createElement("dialog");
  dialog.className = "navigation-dialog";
  dialog.setAttribute("aria-label", "Menu de navegação");
  const footer = document.createElement("footer");
  footer.className = "navigation-footer";
  for (const label of ["Termos de Uso", "Política de Privacidade"]) {
    footer.append(createLink(label, destinations[label], "navigation-legal"));
  }

  dialog.append(criarCabecalho(), criarLista(destinations, pessoais), footer);
  container.append(trigger, dialog);
  conectarMenu(trigger, dialog);
  // Uma assinatura acompanha o menu por toda a vida do documento, inclusive no histórico.
  observarSessao((estado) => atualizarAtalhos(pessoais, estado));
}
