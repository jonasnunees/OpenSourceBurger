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

observarSessao(estado => {
  if (excluida) {
    document.querySelector('[data-sessao-estado]').hidden = true;
    document.querySelector('[data-sessao-conteudo]').hidden = true;
    return;
  }
  autenticado = estado.tipo === 'autenticado';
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
