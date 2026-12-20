/** @file Acessos da equipe e histórico de operações, exclusivos do administrador. */
import { $, texto, tempo } from "./interface-administrativa.js";
let equipe = [];
/** Mantém a permissão anterior para detectar edições concorrentes no servidor.
 * @param {Object[]} pessoas Contas autorizadas.
 * @returns {void}
 */
export function preencherEquipe(pessoas) {
  equipe = pessoas;
  const lista = $("[data-admin-equipe]");
  lista.replaceChildren();
  for (const pessoa of equipe) {
    const li = document.createElement("li");
    li.textContent = `${pessoa.nome || pessoa.email} · ${pessoa.email} · ${pessoa.permissao === "admin" ? "Administrador" : "Funcionário"} · Identificador: ${pessoa.conta}`;
    lista.append(li);
  }
}
/** Prepara a mudança de acesso sem conceder permissões no navegador.
 * @param {Function} preparar Solicita confirmação.
 * @returns {void}
 */
export function iniciarEquipe(preparar) {
  $("[data-admin-equipe-formulario]").addEventListener("submit", (e) => {
    e.preventDefault();
    const conta = $("#conta-equipe").value.trim();
    preparar(
      {
        acao: "permissao",
        conta,
        anterior: equipe.find((p) => p.conta === conta)?.permissao ?? null,
        permissao: $("#permissao-equipe").value,
      },
      `Alterar acesso da conta ${conta} para ${$("#permissao-equipe").selectedOptions[0].textContent}?`,
    );
  });
}
/** Exibe o histórico da página confirmada.
 * @param {Object[]} eventos Operações visíveis.
 * @param {number} paginaAuditoria Índice da página.
 * @returns {void}
 */
export function preencherAuditoria(eventos, paginaAuditoria) {
  const lista = $("[data-admin-auditoria]");
  lista.replaceChildren();
  for (const evento of eventos) {
    const item = document.createElement("li"),
      p = document.createElement("p"),
      t = document.createElement("time"),
      dados = document.createElement("p");
    p.textContent = `${evento.acao} · ${evento.autor}`;
    tempo(t, evento.criadoEm);
    dados.textContent = JSON.stringify(evento.dados);
    lista.append(item);
    item.append(p, t, dados);
  }
  texto(
    "[data-auditoria-pagina]",
    `Página ${paginaAuditoria + 1}${eventos.length ? "" : " · Nenhuma operação encontrada"}`,
  );
}
