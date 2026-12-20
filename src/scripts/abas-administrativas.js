/** @file Seleção de abas por perfil, clique e teclado. */
import { $ } from "./interface-administrativa.js";
const listaAbas = $("[data-admin-abas]");
if (!listaAbas) throw new Error("Falta a lista de abas administrativas.");
const abas = [...listaAbas.querySelectorAll('[role="tab"]')];
if (!abas.length) throw new Error("Nenhuma aba administrativa encontrada.");
let abaAtiva = abas[0];
/**
 * Sincroniza o painel visível e a navegação por teclado.
 * @param {HTMLElement} aba Aba escolhida.
 * @returns {void}
 */
function selecionarAba(aba) {
  abaAtiva = aba;
  for (const botao of abas) {
    const ativa = botao === aba;
    botao.setAttribute("aria-selected", String(ativa));
    botao.tabIndex = ativa ? 0 : -1;
    document.getElementById(botao.getAttribute("aria-controls")).hidden = !ativa;
  }
}

listaAbas.addEventListener("click", (evento) => {
  const aba = evento.target.closest('[role="tab"]');
  if (!aba || aba.hidden) return;
  selecionarAba(aba);
  aba.scrollIntoView({
    block: "nearest",
    inline: "nearest",
    behavior: "instant",
  });
});

listaAbas.addEventListener("keydown", (evento) => {
  const disponiveis = abas.filter((aba) => !aba.hidden);
  const indice = disponiveis.indexOf(evento.target);
  if (indice < 0) return;
  const ultima = disponiveis.length - 1;
  const destinos = {
    ArrowLeft: indice === 0 ? ultima : indice - 1,
    ArrowRight: indice === ultima ? 0 : indice + 1,
    Home: 0,
    End: ultima,
  };
  if (!Object.hasOwn(destinos, evento.key)) return;
  evento.preventDefault();
  const aba = disponiveis[destinos[evento.key]];
  selecionarAba(aba);
  aba.focus({ preventScroll: true });
  aba.scrollIntoView({
    block: "nearest",
    inline: "nearest",
    behavior: "instant",
  });
});

/** Restringe a navegação visual. A autorização de cada operação pertence ao servidor.
 * @param {string} papel Perfil confirmado.
 * @returns {void}
 */
export function configurarAbas(papel) {
  for (const aba of abas)
    aba.hidden = aba.hasAttribute("data-admin-exclusivo") && papel !== "admin";
  selecionarAba(abaAtiva.hidden ? abas[0] : abaAtiva);
}
