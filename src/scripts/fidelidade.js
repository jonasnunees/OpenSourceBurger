/** @file Consulta de prêmios e saldo de fidelidade. */
import { formatarPontos } from "./formatacao.js";
import { verificarSessao, observarSessao } from "./sessao.js";
import { carregarProdutos } from "./catalogo-remoto.js";
import { proximoLote } from "./paginacao.js";
// Controla as abas, a pesquisa e a exibição dos prêmios; os cálculos ficam em outro módulo.
import { setupBackToTop } from "./voltar-ao-topo.js";
import { mountNavigation } from "../components/navegacao.js";
import { prepararPremios, rewardsPageSize } from "../config/fidelidade.js";
import { carregarPremios, consultarSaldo } from "./premios-remotos.js";
import { filterRewards, premioDisponivel } from "./regras-de-fidelidade.js";

// Insere o menu no contêiner marcado no HTML. Os destinos comuns são resolvidos pelo componente.
mountNavigation(document.querySelector("[data-navigation]"));

// Converte os links do HTML em botões de abas e associa cada um ao painel correspondente.
const tabsContainer = document.querySelector(".loyalty-tabs");
const panels = [...document.querySelectorAll(".loyalty-panel")];
const tabs = [...tabsContainer.querySelectorAll("a")].map((link, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.id = link.id;
  button.textContent = link.textContent;
  button.setAttribute("role", "tab");
  button.setAttribute("aria-controls", panels[index].id);
  link.replaceWith(button);
  return button;
});
tabsContainer.setAttribute("role", "tablist");
panels.forEach((panel, index) => {
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", tabs[index].id);
  panel.tabIndex = 0;
});

// Guarda os elementos da interface e o estado da lista: resultados filtrados, total visível e aba ativa.
const search = document.querySelector("#buscar-premio");
const list = document.querySelector("#lista-premios");
const template = document.querySelector("#modelo-premio");
const results = document.querySelector("#resultado-premios");
const moreButton = document.querySelector("[data-load-more]");
let loyaltyRewards = [];
let porId = new Map();
let filtered = [];
let visibleCount = 0;
let activePanel;
// Só libera a escolha depois de consultar o saldo da sessão atual no servidor.
let saldoDisponivel = null;
/**
 * @param {HTMLElement} link Controle de resgate.
 * @param {Object} reward Prêmio do cartão.
 * @returns {void}
 */
function atualizarEscolhaPremio(link, reward) {
  link.hidden =
    saldoDisponivel === null || saldoDisponivel < BigInt(reward.requiredPoints);
}
/**
 * Reavalia os resgates visíveis com o saldo da sessão.
 * @returns {void}
 */
function atualizarEscolhas() {
  for (const link of list.querySelectorAll("[data-resgatar]")) {
    const reward = porId.get(link.dataset.rewardId);
    if (reward) atualizarEscolhaPremio(link, reward);
  }
}
/**
 * @param {Object} reward Prêmio preparado com custo e imagem.
 * @param {boolean} animate Indica se o cartão pertence ao próximo lote.
 * @returns {{row: DocumentFragment, item: HTMLElement}} Cartão e referência para foco.
 */
function criarCartao(reward, animate) {
  const row = template.content.cloneNode(true);
  row.querySelector("[data-reward-name]").textContent = reward.name;
  const resgatar = row.querySelector("[data-resgatar]");
  if (premioDisponivel(reward)) {
    resgatar.dataset.rewardId = reward.id;
    atualizarEscolhaPremio(resgatar, reward);
    resgatar.href = `finalizar-pedido.html?resgate=${encodeURIComponent(reward.id)}`;
    resgatar.setAttribute("aria-label", `Escolher prêmio: ${reward.name}`);
  }
  row.querySelector(".loyalty-reward-points").textContent = reward.available
    ? `${formatarPontos(reward.requiredPoints)} pontos`
    : "Temporariamente indisponível — valor pendente";
  if (reward.demoPrice || !reward.productIds?.length)
    row.querySelector(".loyalty-reward-points").textContent =
      "Resgate indisponível — cadastro comercial pendente";
  const image = row.querySelector("[data-reward-image]");
  image.src = reward.imageUrl;
  const item = row.querySelector("li");
  if (animate) item.classList.add("loyalty-reward-entering");

  return { row, item };
}

/**
 * Acrescenta até um lote de prêmios, copiando o template (modelo HTML que não aparece sozinho na tela).
 * @param {Object} [options] Opções de apresentação do lote.
 * @param {boolean} [options.animate] Anima os novos cartões.
 * @returns {void}
 */
function appendRewards({ animate = false } = {}) {
  // Agrupa as novas linhas em memória antes de inseri-las juntas na lista.
  const fragment = document.createDocumentFragment();
  const {
    lote: next,
    totalExibido,
    terminou: finished,
  } = proximoLote(filtered, visibleCount, rewardsPageSize);
  let firstNewRow;
  for (const reward of next) {
    const { row, item } = criarCartao(reward, animate);
    firstNewRow ??= item;
    fragment.append(row);
  }
  list.append(fragment);
  visibleCount = totalExibido;
  // Antes de ocultar o botão que está com foco, transfere o foco ao primeiro item novo, sem mover a página.
  if (finished && document.activeElement === moreButton && firstNewRow) {
    firstNewRow.tabIndex = -1;
    firstNewRow.focus({ preventScroll: true });
    firstNewRow.addEventListener(
      "blur",
      () => firstNewRow.removeAttribute("tabindex"),
      { once: true },
    );
  }
  moreButton.hidden = finished;
  results.textContent =
    filtered.length === 0
      ? "Nenhum prêmio encontrado."
      : `${visibleCount} de ${filtered.length} prêmios exibidos.`;
}

/**
 * Uma nova busca considera todo o catálogo e reinicia a exibição no primeiro lote.
 * @returns {void}
 */
function resetSearch() {
  filtered = filterRewards(loyaltyRewards, search.value);
  visibleCount = 0;
  list.replaceChildren();
  appendRewards();
}

/**
 * Mantém apenas o painel escolhido visível e sincroniza seleção e foco para tecnologias assistivas.
 * @param {string} id Identificador.
 * @returns {void}
 */
function selectTab(id) {
  const destino = panels.some((panel) => panel.id === id) ? id : "premios";
  if (destino === activePanel) return;
  activePanel = destino;
  panels.forEach((panel, index) => {
    const selected = panel.id === activePanel;
    panel.hidden = !selected;
    tabs[index].setAttribute("aria-selected", String(selected));
    tabs[index].tabIndex = selected ? 0 : -1;
  });
  // A consulta autenticada de pontos é coordenada pelo observador da sessão.
}

/**
 * Lê a parte da URL após # para restaurar a aba indicada pelo endereço.
 * @returns {void}
 */
function readHash() {
  selectTab(location.hash.slice(1));
}

/**
 * Registra a troca de aba no histórico para permitir usar Voltar e Avançar no navegador.
 * @param {number} index Índice da aba.
 * @returns {void}
 */
function activateTab(index) {
  const id = panels[index].id;
  if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
  selectTab(id);
}

// Setas percorrem as abas; Home e End levam à primeira e à última. O foco acompanha a seleção.
tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => activateTab(index));
  tab.addEventListener("keydown", (event) => {
    const next =
      event.key === "ArrowRight"
        ? (index + 1) % tabs.length
        : event.key === "ArrowLeft"
          ? (index + tabs.length - 1) % tabs.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? tabs.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    activateTab(next);
    tabs[next].focus();
  });
});

// Ativa os controles somente após preparar a interface e conecta os eventos de busca e navegação.
search.addEventListener("input", resetSearch);
moreButton.setAttribute("aria-controls", list.id);
moreButton.addEventListener("click", () => appendRewards({ animate: true }));
window.addEventListener("hashchange", readHash);
window.addEventListener("popstate", readHash);

// Restaura as abas e carrega o catálogo público independentemente da sessão.

readHash();
const notice = document.querySelector("[data-rewards-unavailable]");
const retry = document.querySelector("[data-rewards-retry]");
let loading = false;

/** @returns {Promise<Object[]>} Prêmios precificados a partir das duas fontes vigentes. */
async function obterCatalogo() {
  const [produtos, definicoes] = await Promise.all([
    carregarProdutos(),
    carregarPremios(),
  ]);
  return prepararPremios(produtos, definicoes);
}
/**
 * @returns {Promise<void>}
 */
async function loadRewards() {
  if (loading) return;
  loading = true;
  const fromRetry = document.activeElement === retry;
  retry.hidden = true;
  notice.hidden = false;
  notice.textContent = "Carregando prêmios e preços atuais.";
  list.setAttribute("aria-busy", "true");
  try {
    loyaltyRewards = await obterCatalogo();
    porId = new Map(loyaltyRewards.map((premio) => [premio.id, premio]));
    resetSearch();
    search.disabled = false;
    notice.hidden = true;
    if (fromRetry) search.focus();
  } catch {
    notice.textContent =
      "Não foi possível carregar os prêmios. Tente novamente.";
    retry.hidden = false;
  } finally {
    loading = false;
    list.setAttribute("aria-busy", "false");
  }
}
retry.addEventListener("click", loadRewards);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
loadRewards();

setupBackToTop({ targetSelector: "#loyalty-title" });

// Invalida consultas antigas ao sair, ocultar a página ou mudar de sessão.
const mensagemPontos = document.querySelector("[data-pontos-acesso]");
const resumoPontos = document.querySelector("[data-points-summary]");
const saldoPontos = document.querySelector("[data-points-balance]");
const tentarPontos = document.querySelector("[data-pontos-tentar]");
let versaoPontos = 0,
  sessaoPontos = "verificando";
/**
 * Descarta o saldo da sessão anterior.
 * @returns {void}
 */
function limparPontos() {
  versaoPontos++;
  if (saldoDisponivel !== null) {
    saldoDisponivel = null;
    atualizarEscolhas();
  }
  resumoPontos.hidden = true;
  saldoPontos.textContent = "";
  tentarPontos.hidden = true;
}
/**
 * @returns {Promise<void>}
 */
async function carregarPontos() {
  limparPontos();
  const versao = versaoPontos;
  mensagemPontos.textContent = "Carregando seus pontos.";
  try {
    const saldo = await consultarSaldo();
    if (versao !== versaoPontos) return;
    saldoDisponivel = saldo;
    atualizarEscolhas();
    saldoPontos.textContent = formatarPontos(saldo);
    resumoPontos.hidden = false;
    mensagemPontos.textContent =
      saldo === 0n
        ? "Você ainda não tem pontos acumulados."
        : "Saldo consultado na sua conta.";
  } catch (erro) {
    if (versao !== versaoPontos) return;
    mensagemPontos.textContent = erro.message;
    tentarPontos.hidden = false;
  }
}
tentarPontos.addEventListener("click", () => {
  if (sessaoPontos === "autenticado") void carregarPontos();
  else void verificarSessao();
});
observarSessao((estado) => {
  sessaoPontos = estado.tipo;
  document.querySelector("[data-pontos-login]").hidden =
    estado.tipo === "autenticado";
  if (estado.tipo === "autenticado" && !document.hidden) {
    void carregarPontos();
    return;
  }
  limparPontos();
  mensagemPontos.textContent =
    estado.tipo === "verificando"
      ? "Verificando o acesso à conta."
      : estado.tipo === "erro"
        ? "Não foi possível verificar sua sessão."
        : "Entre e confirme seu e-mail para consultar seus pontos.";
  tentarPontos.hidden = estado.tipo !== "erro";
});
