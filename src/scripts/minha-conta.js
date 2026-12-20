/** @file Perfil e benefícios da conta. */
import { formatarPontos } from "./formatacao.js";
import { limparSenha } from "../components/campo-senha.js";
// A consulta do perfil só começa após validação da sessão no servidor.
import { mountNavigation } from "../components/navegacao.js";
import { controleDeRecusa, protegerPaginaPessoal } from "./acesso-pessoal.js";
import {
  observarSessao,
  solicitarAuth,
  confirmarExclusaoLocal,
} from "./sessao.js";
mountNavigation(document.querySelector("[data-navigation]"));
protegerPaginaPessoal({ perfil: true });

const abrir = document.querySelector("[data-conta-excluir]");
const dialogo = document.querySelector("[data-exclusao-dialogo]");
const formulario = document.querySelector("[data-exclusao-formulario]");
const cancelar = document.querySelector("[data-exclusao-cancelar]");
const mensagem = document.querySelector("[data-exclusao-mensagem]");
let ocupado = false;
let autenticado = false;
let excluida = false;

const pontos = document.querySelector("[data-conta-pontos]");
const tentarPontos = document.querySelector("[data-conta-pontos-tentar]");
let versao = 0;
const cupons = document.querySelector("[data-conta-cupons]");
const linkCupons = document.querySelector("[data-conta-cupons-link]");
const tentarCupons = document.querySelector("[data-conta-cupons-tentar]");

/** @param {Object} resultado Saldo oficial em pontos.
 * @returns {void} Só apresenta zero após confirmação da API.
 * @throws {Error} Se a API não retornar um saldo inteiro não negativo.
 */
function mostrarPontos(resultado) {
  if (!/^[0-9]+$/.test(resultado?.saldo)) throw new Error("Saldo inválido.");
  const saldo = BigInt(resultado.saldo);
  pontos.textContent =
    saldo === 0n
      ? "Você ainda não possui pontos disponíveis."
      : `Você possui ${formatarPontos(saldo)} pontos.`;
}
/** @param {Object[]} resultado Todos os cupons salvos, inclusive inativos.
 * @returns {void}
 * @throws {Error} Se a resposta não for uma lista de cupons.
 */
function mostrarCupons(resultado) {
  if (!Array.isArray(resultado))
    throw new Error("Resposta de cupons inválida.");
  cupons.textContent = resultado.length ? "" : "Você não possui cupons.";
  cupons.hidden = resultado.length > 0;
  linkCupons.hidden = resultado.length === 0;
}
/** @param {string} acao Recurso consultado.
 * @param {HTMLElement} aviso Região de estado.
 * @param {HTMLButtonElement} tentar Botão de nova tentativa.
 * @param {Function} mostrar Apresentação do resultado.
 * @param {Object} [dados] Parâmetros da consulta.
 * @returns {Function} Atualiza o benefício de forma independente. */
function prepararBeneficio(acao, aviso, tentar, mostrar, dados) {
  const recusa = controleDeRecusa();
  tentar.addEventListener("click", () => {
    recusa.reiniciar();
    void carregar();
  });
  /** @returns {Promise<void>} Ignora respostas de outra sessão. */
  async function carregar() {
    if (!autenticado || aviso.hasAttribute("aria-busy")) return;
    const atual = versao;
    aviso.textContent = `Carregando seus ${acao}.`;
    aviso.setAttribute("aria-busy", "true");
    tentar.hidden = true;
    try {
      const { resultado } = await solicitarAuth(acao, dados);
      if (atual !== versao) return;
      mostrar(resultado);
      recusa.reiniciar();
    } catch (erro) {
      if (atual !== versao) return;
      aviso.textContent = `Não foi possível consultar seus ${acao}. Tente novamente.`;
      tentar.hidden = false;
      recusa.tratar(erro);
    } finally {
      if (atual === versao) aviso.removeAttribute("aria-busy");
    }
  }
  return carregar;
}
const carregarPontos = prepararBeneficio(
  "pontos",
  pontos,
  tentarPontos,
  mostrarPontos,
);
const carregarCupons = prepararBeneficio(
  "cupons",
  cupons,
  tentarCupons,
  mostrarCupons,
  { acao: "listar" },
);
observarSessao((estado) => {
  // A mesma geração protege benefícios e o resultado destrutivo do modal.
  ++versao;
  autenticado = estado.tipo === "autenticado" && !excluida;
  if (!autenticado) {
    dialogo.close();
    formulario.reset();
    mensagem.textContent = "";
    bloquearExclusao(false);
  }
  cupons.textContent = "";
  cupons.hidden = false;
  cupons.removeAttribute("aria-busy");
  linkCupons.hidden = true;
  tentarCupons.hidden = true;

  pontos.textContent = "";
  pontos.removeAttribute("aria-busy");
  tentarPontos.hidden = true;
  if (excluida) {
    document.querySelector("[data-sessao-estado]").hidden = true;
    document.querySelector("[data-sessao-conteudo]").hidden = true;
    return;
  }

  if (autenticado) void carregarPontos();
  if (autenticado) void carregarCupons();
  abrir.disabled = !autenticado || ocupado || excluida;
});
abrir.addEventListener("click", () => {
  if (!autenticado || ocupado || excluida) return;
  formulario.reset();
  mensagem.textContent = "";
  dialogo.showModal();
});
cancelar.addEventListener("click", () => dialogo.close());
dialogo.addEventListener("cancel", (evento) => {
  if (ocupado) evento.preventDefault();
});
dialogo.addEventListener("close", () => {
  formulario.reset();
  if (autenticado && !excluida) abrir.focus();
});
/** @param {boolean} bloqueado Indica envio em andamento.
 * @returns {void} */
function bloquearExclusao(bloqueado) {
  ocupado = bloqueado;
  abrir.disabled = bloqueado || !autenticado || excluida;
  formulario.setAttribute("aria-busy", String(bloqueado));
  formulario.querySelectorAll("button, input").forEach((campo) => {
    campo.disabled = bloqueado;
  });
}
formulario.addEventListener("submit", excluirConta);
/** @param {SubmitEvent} evento Confirmação explícita no diálogo.
 * @returns {Promise<void>} Sucesso somente após resposta da API na mesma sessão. */
async function excluirConta(evento) {
  evento.preventDefault();
  if (
    !dialogo.open ||
    ocupado ||
    !autenticado ||
    excluida ||
    !formulario.reportValidity()
  )
    return;
  const senha = formulario.elements.senha.value;
  const atual = versao;
  bloquearExclusao(true);
  mensagem.textContent = "Conferindo sua senha e excluindo a conta. Aguarde.";
  try {
    const resposta = await solicitarAuth("excluir-conta", {
      senha,
      confirmacao: true,
    });
    if (atual !== versao) return;
    if (resposta.etapa !== "conta-excluida")
      throw new Error("A exclusão não foi confirmada. Tente novamente.");
    excluida = true;
    confirmarExclusaoLocal();
    dialogo.close();
    document.querySelector("[data-sessao-estado]").hidden = true;
    document.querySelector("[data-sessao-conteudo]").hidden = true;
    document.querySelector("[data-conta-excluida]").hidden = false;
    document.querySelector("#titulo-conta-excluida").focus();
  } catch (erro) {
    if (atual !== versao) return;
    mensagem.textContent =
      erro.message +
      (erro.status
        ? ""
        : " Se a conta já tiver sido excluída, seu acesso estará encerrado. Confira antes de repetir.");
    mensagem.focus();
  } finally {
    if (atual === versao) {
      bloquearExclusao(false);
      limparSenha(formulario.elements.senha);
    }
  }
}
