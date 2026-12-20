/** @file Consulta e edição dos campos permitidos do perfil autenticado. */
import { mountNavigation } from "../components/navegacao.js";
import {
  consultarPerfil,
  controleDeRecusa,
  protegerPaginaPessoal,
} from "./acesso-pessoal.js";
import { observarSessao, solicitarAuth } from "./sessao.js";
import { validarPerfil } from "./regras-perfil.js";

mountNavigation(document.querySelector("[data-navigation]"));
protegerPaginaPessoal({ preservarFormulario: true });
const formulario = document.querySelector("[data-perfil-formulario]");
const conjunto = formulario.querySelector("fieldset");
const recusa = controleDeRecusa();
let titular;
// O fieldset passa a controlar o bloqueio de todos os campos.
formulario.querySelector("[data-perfil-salvar]").disabled = false;
/** @param {string} nome Campo do perfil.
 * @returns {HTMLInputElement} Controle correspondente. */
const campo = (nome) => formulario.elements.namedItem(nome);
/** @param {string} nome Região do perfil.
 * @returns {HTMLElement} Elemento correspondente. */
const regiao = (nome) => document.querySelector(`[data-perfil-${nome}]`);
let versao = 0;
let editado = false;
let carregado = false;
let salvando = false;
let autorizado = false;
let operacao = 0;
/** @param {string} nome Região de destino.
 * @param {string} [texto] Aviso a apresentar.
 * @returns {void} */
function mensagem(nome, texto = "") {
  regiao(nome).textContent = texto;
  regiao(nome).hidden = !texto;
}
/** @param {Object} [campos] Erros por campo.
 * @returns {void} */
function erros(campos = {}) {
  for (const nome of ["nome", "telefone"]) {
    campo(nome).setAttribute("aria-invalid", String(Boolean(campos[nome])));
    mensagem(`erro-${nome}`, campos[nome] || "");
  }
}
/** @returns {Promise<void>} Perfil confirmado antes de permitir alterações. */
async function carregar() {
  const atual = ++versao;
  carregado = false;
  formulario.hidden = true;
  formulario.setAttribute("aria-busy", "true");
  conjunto.disabled = true;
  mensagem("erro");
  regiao("tentar").hidden = true;
  mensagem("carregando", "Carregando seus dados.");
  try {
    const dados = await consultarPerfil();
    if (atual !== versao) return;
    // Revalidações periódicas não substituem o rascunho já digitado.
    if (titular !== dados.email) limparCampos();
    titular = dados.email;
    recusa.reiniciar();
    if (!editado && !salvando) {
      campo("nome").value = dados.nome || "";
      campo("telefone").value = dados.telefone || "";
      campo("ofertas").checked = dados.ofertas;
    }
    campo("email").value = dados.email;
    formulario.hidden = false;
    carregado = true;
    conjunto.disabled = salvando;
  } catch (erro) {
    if (atual !== versao) return;
    mensagem("erro", erro.message);
    regiao("tentar").hidden = false;
    regiao("tentar").disabled = false;
    recusa.tratar(erro);
  } finally {
    if (atual === versao) {
      mensagem("carregando");
      if (!salvando) formulario.removeAttribute("aria-busy");
    }
  }
}
observarSessao((estado) => {
  autorizado = estado.tipo === "autenticado";
  ++versao;
  carregado = false;
  conjunto.disabled = true;
  if (autorizado) {
    void carregar();
    return;
  }
  // Rascunhos ficam apenas em memória durante verificações transitórias.
  // Sessão encerrada e navegação descartam qualquer dado pessoal.
  if (["visitante", "pendente"].includes(estado.tipo)) limpar();
});
/** @returns {void} Invalida também leituras pendentes ao sair da página. */
function limpar() {
  ++versao;
  limparCampos();
}
/** @returns {void} Descarta os dados e invalida gravações do titular anterior. */
function limparCampos() {
  titular = undefined;
  ++operacao;
  formulario.reset();
  editado = carregado = salvando = false;
  conjunto.disabled = true;
  formulario.removeAttribute("aria-busy");
  erros();
  for (const nome of [
    "mensagem",
    "erro",
    "erro-gravacao",
    "preservado",
    "processando",
    "carregando",
  ])
    mensagem(nome);
}
formulario.addEventListener("input", () => {
  editado = true;
  mensagem("mensagem");
});
regiao("tentar").addEventListener("click", () => {
  if (autorizado) {
    recusa.reiniciar();
    void carregar();
  }
});
formulario.addEventListener("submit", salvarPerfil);
/** @param {SubmitEvent} evento Envio dos campos editáveis, sem o e-mail.
 * @returns {Promise<void>} Resultado da gravação da conta atual. */
async function salvarPerfil(evento) {
  evento.preventDefault();
  if (!autorizado || !carregado || conjunto.disabled || salvando) return;
  const entrada = {
    nome: campo("nome").value,
    telefone: campo("telefone").value,
    ofertas: campo("ofertas").checked,
  };
  const validacao = validarPerfil(entrada);
  erros(validacao.erros);
  mensagem("mensagem");
  mensagem("erro-gravacao");
  mensagem("preservado");
  if (Object.keys(validacao.erros).length) {
    formulario.querySelector('[aria-invalid="true"]')?.focus();
    return;
  }
  salvando = true;
  // Uma nova leitura de sessão invalida o resultado visual, mesmo antes de conhecer o próximo titular.
  const sessao = versao;
  const atual = ++operacao;
  conjunto.disabled = true;
  formulario.setAttribute("aria-busy", "true");
  mensagem("processando", "Salvando suas alterações.");
  try {
    const resultado = await solicitarAuth("atualizar-conta", entrada);
    if (atual !== operacao || sessao !== versao) return;
    if (resultado.etapa !== "perfil-salvo")
      throw new Error("Não foi possível confirmar a gravação.");
    editado = false;
    mensagem("mensagem", "Dados salvos com sucesso.");
  } catch (erro) {
    if (atual !== operacao || sessao !== versao) return;
    erros(erro.campos);
    mensagem("erro-gravacao", erro.message);
    mensagem(
      "preservado",
      "Suas alterações continuam no formulário. Confira os dados e tente salvar novamente.",
    );
    recusa.tratar(erro);
  } finally {
    if (atual === operacao) {
      salvando = false;
      conjunto.disabled = !autorizado || !carregado;
      if (carregado || !autorizado) formulario.removeAttribute("aria-busy");
      mensagem("processando");
    }
  }
}
window.addEventListener("pagehide", limpar);
