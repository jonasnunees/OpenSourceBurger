/** @file Perfil e benefícios da conta. */
import { formatarPontos } from "./formatacao.js";
import "../components/campo-senha.js";
// A consulta do perfil só começa após validação da sessão no servidor.
import { mountNavigation } from "../components/navegacao.js";
import { protegerPaginaPessoal } from "./acesso-pessoal.js";
import { observarSessao, solicitarAuth, confirmarExclusaoLocal } from './sessao.js';
mountNavigation(document.querySelector("[data-navigation]"));
protegerPaginaPessoal({ perfil: true });

const abrir = document.querySelector('[data-conta-excluir]');
const dialogo = document.querySelector('[data-exclusao-dialogo]');
const formulario = document.querySelector('[data-exclusao-formulario]');
const cancelar = document.querySelector('[data-exclusao-cancelar]');
const mensagem = document.querySelector('[data-exclusao-mensagem]');
let ocupado = false;
let autenticado = false;
let excluida = false;

const pontos = document.querySelector('[data-conta-pontos]');
const tentarPontos = document.querySelector('[data-conta-pontos-tentar]');
let versaoPontos = 0;

/**
 * Consulta o saldo oficial e descarta respostas de uma sessão anterior.
 * @returns {Promise<void>}
 */
async function carregarPontos() {
  const versao = ++versaoPontos;
  pontos.textContent = 'Carregando seus pontos.';
  pontos.setAttribute('aria-busy', 'true');
  tentarPontos.hidden = true;
  try {
    const { resultado } = await solicitarAuth('pontos');
    if (versao !== versaoPontos) return;
    if (!/^[0-9]+$/.test(resultado?.saldo)) throw new Error('Saldo inválido.');
    const saldo = BigInt(resultado.saldo);
    pontos.textContent = saldo === 0n
      ? 'Você ainda não possui pontos disponíveis.'
      : `Você possui ${formatarPontos(saldo)} pontos.`;
  } catch {
    if (versao !== versaoPontos) return;
    pontos.textContent = 'Não foi possível consultar seus pontos. Tente novamente.';
    tentarPontos.hidden = false;
  } finally {
    if (versao === versaoPontos) pontos.removeAttribute('aria-busy');
  }
}
tentarPontos.addEventListener('click', () => {
  if (autenticado && !excluida) void carregarPontos();
});

const cupons = document.querySelector('[data-conta-cupons]');
const linkCupons = document.querySelector('[data-conta-cupons-link]');
const tentarCupons = document.querySelector('[data-conta-cupons-tentar]');
let versaoCupons = 0;

/**
 * A existência de cupons salvos vem da mesma consulta usada em Meus cupons.
 * @returns {Promise<void>}
 */
async function carregarCupons() {
  const versao = ++versaoCupons;
  cupons.hidden = false;
  cupons.textContent = 'Carregando seus cupons.';
  cupons.setAttribute('aria-busy', 'true');
  linkCupons.hidden = true;
  tentarCupons.hidden = true;
  try {
    const { resultado } = await solicitarAuth('cupons', { acao: 'listar' });
    if (versao !== versaoCupons) return;
    if (!Array.isArray(resultado)) throw new Error('Resposta de cupons inválida.');
    cupons.textContent = resultado.length ? '' : 'Você não possui cupons.';
    cupons.hidden = resultado.length > 0;
    linkCupons.hidden = resultado.length === 0;
  } catch {
    if (versao !== versaoCupons) return;
    cupons.textContent = 'Não foi possível consultar seus cupons. Tente novamente.';
    tentarCupons.hidden = false;
  } finally {
    if (versao === versaoCupons) cupons.removeAttribute('aria-busy');
  }
}
tentarCupons.addEventListener('click', () => {
  if (autenticado && !excluida) void carregarCupons();
});

observarSessao(estado => {
  ++versaoCupons;
  cupons.textContent = '';
  cupons.hidden = false;
  cupons.removeAttribute('aria-busy');
  linkCupons.hidden = true;
  tentarCupons.hidden = true;
  ++versaoPontos;
  pontos.textContent = '';
  pontos.removeAttribute('aria-busy');
  tentarPontos.hidden = true;
  if (excluida) {
    document.querySelector('[data-sessao-estado]').hidden = true;
    document.querySelector('[data-sessao-conteudo]').hidden = true;
    return;
  }
  autenticado = estado.tipo === 'autenticado';
  if (autenticado) void carregarPontos();
  if (autenticado) void carregarCupons();
  abrir.disabled = !autenticado || ocupado || excluida;
  if (!autenticado && !ocupado && dialogo.open) dialogo.close();
});
abrir.addEventListener('click', () => {
  if (!autenticado || ocupado || excluida) return;
  formulario.reset();
  mensagem.textContent = '';
  dialogo.showModal();
});
cancelar.addEventListener('click', () => dialogo.close());
dialogo.addEventListener('cancel', evento => { if (ocupado) evento.preventDefault(); });
dialogo.addEventListener('close', () => { formulario.reset(); if (!excluida) abrir.focus(); });
formulario.addEventListener('submit', async evento => {
  evento.preventDefault();
  if (ocupado || !autenticado || excluida || !formulario.reportValidity()) return;
  const senha = formulario.elements.senha.value;
  ocupado = true;
  abrir.disabled = true;
  formulario.setAttribute('aria-busy', 'true');
  formulario.querySelectorAll('button, input').forEach(campo => { campo.disabled = true; });
  mensagem.textContent = 'Conferindo sua senha e excluindo a conta. Aguarde.';
  try {
    const resposta = await solicitarAuth('excluir-conta', { senha, confirmacao: true });
    if (resposta.etapa !== 'conta-excluida') throw new Error('A exclusão não foi confirmada. Tente novamente.');
    excluida = true;
    confirmarExclusaoLocal();
    dialogo.close();
    document.querySelector('[data-sessao-estado]').hidden = true;
    document.querySelector('[data-sessao-conteudo]').hidden = true;
    document.querySelector('[data-conta-excluida]').hidden = false;
    document.querySelector('#titulo-conta-excluida').focus();
  } catch (erro) {
    mensagem.textContent = erro.message + (erro.status ? '' : ' Se a conta já tiver sido excluída, seu acesso estará encerrado; confira antes de repetir.');
    mensagem.focus();
  } finally {
    formulario.elements.senha.value = '';
    ocupado = false;
    formulario.removeAttribute('aria-busy');
    formulario.querySelectorAll('button, input').forEach(campo => { campo.disabled = false; });
    abrir.disabled = !autenticado || excluida;
  }
});
