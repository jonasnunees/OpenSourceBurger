/** @file Lista e edição dos endereços da conta. */
import { MAX_ENDERECOS } from "../config/limites-comerciais.js";
import { mountNavigation } from '../components/navegacao.js';
import { protegerPaginaPessoal } from './acesso-pessoal.js';
import { observarSessao, solicitarAuth, verificarSessao } from './sessao.js';
import { camposEndereco, validarEndereco, idEnderecoValido } from './regras-enderecos.js';
mountNavigation(document.querySelector('[data-navigation]'));
protegerPaginaPessoal({preservarFormulario:true});
/**
 * Busca um elemento.
 * @param {string} seletor Seletor CSS.
 * @returns {Element|null} Primeiro elemento.
 */
const $ = seletor => document.querySelector(seletor);
const form = $('.conta-formulario');
const lista = $('[data-enderecos-lista]');
const dialogo = $('[data-excluir-endereco]');
const id = new URLSearchParams(location.search).get('id');
let versao = 0, autorizado = false, ocupado = false, editado = false, carregado = false, alvo;
/**
 * Localiza um campo.
 * @param {string} nome Nome no formulário.
 * @returns {Element|RadioNodeList|null} Controle encontrado.
 */
const campo = nome => form.elements.namedItem(nome);
/**
 * Mostra ou oculta uma mensagem.
 * @param {string} seletor Destino.
 * @param {string} [texto] Mensagem.
 * @returns {void} Atualiza a interface.
 */
function aviso(seletor, texto='') { const el=$(seletor); if(el) {el.textContent=texto; el.hidden=!texto;} }
/**
 * Sincroniza a disponibilidade dos controles.
 * @returns {void} Atualiza a interface.
 */
function bloquear() {
  if(form) form.querySelector('fieldset').disabled = !autorizado || !carregado || ocupado;
  document.querySelectorAll('[data-enderecos-lista] button').forEach(b => b.disabled = !autorizado || ocupado || b.dataset.bloqueado === 'true');
}
/**
 * Revalida o acesso em caso de recusa.
 * @param {Error} erro Falha da API.
 * @returns {void} Atualiza a interface.
 */
function erroSessao(erro) { if([401,403].includes(erro.status)) void verificarSessao(); }
// Cada mudança de sessão invalida respostas antigas. Rascunhos não saem da memória.
observarSessao(estado => {
  autorizado = estado.tipo === 'autenticado'; ++versao; bloquear();
  dialogo?.close(); alvo = undefined;
  if(autorizado) void carregar();
  else if(['visitante','pendente'].includes(estado.tipo)) limpar();
});
/**
 * Consulta a lista antes de permitir inclusão ou edição.
 * @returns {Promise<void>} Carregamento concluído.
 */
async function carregar() {
  const atual = ++versao;
  aviso(form?'[data-endereco-carregando]':'[data-enderecos-carregando]','Carregando endereços.');
  const erroEl = $(form?'[data-endereco-consulta-erro]':'[data-enderecos-erro]'); erroEl.hidden=true;
  try {
    const {enderecos} = await solicitarAuth('enderecos');
    if(atual !== versao) return;
    if(form) {
      if(id && !idEnderecoValido(id)) throw new Error('Endereço inválido. Volte à lista.');
      const endereco = enderecos.find(e => e.id === id);
      if(id && !endereco) throw new Error('Endereço não encontrado na sua conta.');
      if(!id && enderecos.length >= MAX_ENDERECOS) throw new Error(`Limite de ${MAX_ENDERECOS} endereços atingido. Volte à lista.`);
      if(!editado) {
        for(const [nome,[chave]] of Object.entries(camposEndereco)) campo(nome).value = endereco?.data[chave] || '';
        campo('padrao').checked = endereco?.is_primary || !enderecos.length;
      }
      campo('padrao').disabled = Boolean(endereco?.is_primary || !enderecos.length);
      if(endereco) { $('#titulo-pagina').textContent='Editar endereço'; document.title='Open Source Burger | Editar endereço'; $('.conta-interna-header > p').textContent='Editar endereço'; }
      carregado=true;
    } else renderizar(enderecos);
  } catch(erro) {
    if(atual !== versao) return;
    erroEl.hidden=false;
    erroEl.querySelector('p').textContent=erro.message;
    const tentar=erroEl.querySelector('button'); tentar.disabled=false;
    erroSessao(erro);
  } finally {
    if(atual === versao) { aviso(form?'[data-endereco-carregando]':'[data-enderecos-carregando]'); bloquear(); }
  }
}
/**
 * Exibe endereços e o limite de cadastro.
 * @param {Object[]} enderecos Endereços atuais.
 * @returns {void} Atualiza a interface.
 */
function renderizar(enderecos) {
  lista.replaceChildren(); lista.hidden=!enderecos.length;
  $('[data-enderecos-vazio]').hidden=Boolean(enderecos.length);
  $('[data-enderecos-limite]').hidden=enderecos.length < MAX_ENDERECOS;
  $('[data-endereco-novo]').hidden=enderecos.length >= MAX_ENDERECOS;
  for(const endereco of enderecos) {
    const item=$('#modelo-endereco').content.cloneNode(true);
    const preencher=(chave,texto) => { const el=item.querySelector(`[data-endereco-${chave}]`); el.textContent=texto; el.hidden=!texto; };
    preencher('destinatario',endereco.data.recipient);
    preencher('logradouro',`${endereco.data.street}, ${endereco.data.number} — ${endereco.data.neighborhood}, ${endereco.data.city}/${endereco.data.state}`);
    preencher('cep',`CEP ${endereco.data.postalCode}`);
    preencher('complemento',endereco.data.complement);
    preencher('referencia',endereco.data.reference);
    item.querySelector('[data-endereco-padrao]').hidden=!endereco.is_primary;
    item.querySelector('[data-endereco-aviso-padrao]').hidden=!endereco.is_primary;
    const editar=item.querySelector('[data-endereco-editar]'); editar.href=`editar-endereco.html?id=${encodeURIComponent(endereco.id)}`; editar.removeAttribute('aria-disabled');
    const padrao=item.querySelector('[data-endereco-definir-padrao]'); padrao.hidden=endereco.is_primary;
    padrao.addEventListener('click',()=> {
      const dados={id:endereco.id,padrao:true};
      for(const [nome,[chave]] of Object.entries(camposEndereco)) dados[nome]=endereco.data[chave] || '';
      void gravar('salvar-endereco',dados);
    });
    const excluir=item.querySelector('[data-endereco-excluir]'); excluir.dataset.bloqueado=String(endereco.is_primary);
    excluir.addEventListener('click',()=> {if(!autorizado || ocupado || endereco.is_primary)return; alvo=endereco; $('[data-excluir-endereco-resumo]').textContent=`${endereco.data.recipient}: ${endereco.data.street}, ${endereco.data.number}`; aviso('[data-excluir-endereco-erro]'); $('[data-confirmar-exclusao]').disabled=false; dialogo.showModal();});
    lista.append(item);
  }
}
/**
 * Envia a operação e atualiza a lista.
 * @param {string} acao Operação solicitada.
 * @param {Object} dados Campos enviados.
 * @returns {Promise<void>} Operação tratada.
 */
async function gravar(acao,dados) {
  if(!autorizado || ocupado) return;
  ocupado=true; const atual=versao; bloquear();
  if(form) form.setAttribute('aria-busy','true');
  const erroSeletor=form?'[data-endereco-gravacao-erro]':dialogo?.open?'[data-excluir-endereco-erro]':'[data-enderecos-gravacao-erro]';
  aviso(erroSeletor);
  const processamento=form?'[data-endereco-salvando]':'[data-enderecos-processando]';
  aviso(processamento,'Salvando alterações.');
  if(dialogo?.open) $('[data-confirmar-exclusao]').disabled=true;
  try {
    const resultado=await solicitarAuth(acao,dados);
    if(atual!==versao)return;
    if(resultado.etapa!=='endereco-atualizado') throw new Error('Não foi possível confirmar a gravação.');
    if(form) { editado=false; aviso('[data-endereco-sucesso]','Endereço salvo com sucesso.'); location.assign('enderecos.html'); }
    else { dialogo.close(); alvo=undefined; aviso('[data-enderecos-mensagem]','Alteração salva com sucesso.'); await carregar(); }
  } catch(erro) {if(atual===versao) {aviso(erroSeletor,erro.message); erroSessao(erro);} }
  finally {ocupado=false; bloquear(); form?.removeAttribute('aria-busy'); aviso(processamento); if(dialogo) $('[data-confirmar-exclusao]').disabled=!autorizado;}
}
$('[data-enderecos-tentar], [data-endereco-tentar]')?.addEventListener('click',()=> {if(autorizado)void carregar();});
$('[data-confirmar-exclusao]')?.addEventListener('click',()=> {if(alvo)void gravar('excluir-endereco',{id:alvo.id});});
if(form) {
  form.querySelectorAll('button').forEach(b=>b.disabled=false);
  form.addEventListener('input',()=> {editado=true; aviso('[data-endereco-sucesso]');});
  form.addEventListener('submit',evento=> {
    evento.preventDefault(); if(!carregado || !autorizado || ocupado)return;
    const dados={padrao:campo('padrao').checked,...(id?{id}:{})};
    for(const nome of Object.keys(camposEndereco)) dados[nome]=campo(nome).value;
    const {erros}=validarEndereco(dados);
    for(const nome of Object.keys(camposEndereco)) campo(nome).setAttribute('aria-invalid',String(Boolean(erros[nome])));
    if(Object.keys(erros).length) {aviso('[data-endereco-gravacao-erro]','Confira os campos do endereço.'); form.querySelector('[aria-invalid="true"]')?.focus();return;}
    void gravar('salvar-endereco',dados);
  });
  // O CEP é dado público. A consulta não envia identificação ou cookies da conta.
  $('[data-consultar-cep]').addEventListener('click',async()=> {
    if(!autorizado || ocupado)return;
    const cep=campo('cep').value; if(!/^\d{8}$/.test(cep)) {aviso('[data-cep-mensagem]','Informe os 8 números do CEP.');return;}
    const atual=versao; const rascunho=JSON.stringify(Object.fromEntries(new FormData(form)));
    const botao=$('[data-consultar-cep]'); botao.disabled=true;
    aviso('[data-cep-mensagem]','Consultando CEP.');
    try {
      const resposta=await fetch(`https://viacep.com.br/ws/${cep}/json/`,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
      if(!resposta.ok)throw new Error(); const dados=await resposta.json();
      if(atual!==versao || rascunho!==JSON.stringify(Object.fromEntries(new FormData(form))))return;
      if(dados.erro) {aviso('[data-cep-mensagem]','CEP não encontrado. Confira o CEP ou preencha manualmente.');return;}
      for(const [nome,chave] of Object.entries({rua:'logradouro',bairro:'bairro',cidade:'localidade',uf:'uf'})) if(typeof dados[chave]==='string')campo(nome).value=dados[chave].slice(0,campo(nome).maxLength);
      editado=true; aviso('[data-cep-mensagem]','Dados preenchidos. Confira e corrija se necessário; informe número e complemento.');
    } catch {if(atual===versao)aviso('[data-cep-mensagem]','Consulta indisponível. Tente novamente ou preencha manualmente.');}
    finally {botao.disabled=false;}
  });
}
/**
 * Descarta dados da sessão anterior.
 * @returns {void} Atualiza a interface.
 */
function limpar() {++versao; $('[data-excluir-endereco-resumo]')?.replaceChildren(); alvo=undefined; form?.reset(); lista?.replaceChildren(); dialogo?.close(); editado=carregado=false; document.querySelectorAll('[data-sessao-conteudo] [role="status"], [data-sessao-conteudo] [role="alert"]').forEach(el=> {if(el.tagName==='P')el.textContent='';}); bloquear();}
window.addEventListener('pagehide',limpar);
