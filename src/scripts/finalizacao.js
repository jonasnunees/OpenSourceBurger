/** @file Revisão, registro e acompanhamento do pedido. */
import { MAX_ENDERECOS } from "../config/limites-comerciais.js";
import { formatarPontos } from "./formatacao.js";
import { mountNavigation } from '../components/navegacao.js';
import { carregarProdutos } from './catalogo-remoto.js';
import { readSelection, saveSelection } from './selecao-pedido.js';
import { solicitarAuth, observarSessao, verificarSessao } from './sessao.js';
import { camposEndereco, validarEndereco, mesmoEndereco } from './regras-enderecos.js';
import { bandeiras } from './regras-finalizacao.js';
import { resumoPedido, linkPedido } from './mensagem-pedido.js';
import { proximasSituacoes, situacoesPedido } from './regras-administracao.js';
import { montarResgate } from './resgate-finalizacao.js';
import { guardarCupomPedido, lerCupomPedido, removerCupomDaUrl } from './cupom-pedido.js';
import { normalizarCodigo } from './regras-cupons.js';
import { consultarSituacaoAtendimento } from './aviso-loja-fechada.js';

mountNavigation(document.querySelector('[data-navigation]'));
/**
 * Busca um elemento da finalização.
 * @param {string} seletor Seletor CSS.
 * @returns {?Element} Elemento encontrado.
 */
const $=seletor=>document.querySelector(seletor);
const form=$('[data-formulario]');
if (!form) throw new Error('Falta o formulário de finalização.');
/**
 * Localiza um campo pelo nome, inclusive grupos de opções.
 * @param {string} nome Nome do campo.
 * @returns {Element|RadioNodeList|null} Controle ou grupo encontrado.
 */
const campo=nome=>form.elements.namedItem(nome);
const escolha=$('[data-identificar-pedido]');
const resultado=$('[data-resultado]');
const etapasPedido=$('[data-etapas-pedido]');
const situacaoPedido=$('[data-situacao-pedido]');
const falhaAndamento=$('[data-falha-andamento]');
const intervaloAndamento=15000;
let pedidoExibido, timerAndamento, consultaAndamento;
const chaveLocal='osb:tentativa-pedido:v1';
let tentativa, entrada, revisao, itens=[], enderecos=[], ocupado=false, geracao=0, cepGeracao=0, incerto=false;
let sessao='verificando', identificacao, inicializado=false;
let enderecosCarregados=false, cadastrandoEndereco=false, enderecoConfirmado;
/**
 * @returns {Object|null} Resgate escolhido ou ausência de seleção.
 */
let lerResgate=()=>null;
let cupom='';
/**
 * Atualiza a orientação principal.
 * @param {string} texto Mensagem ao cliente.
 * @returns {void}
 */
const aviso=texto=>{$('[data-aviso]').textContent=texto;};
/**
 * Mantém orientações da aplicação sem exibir detalhes técnicos de leitura da resposta.
 * @param {unknown} erro Falha durante a operação.
 * @returns {string} Texto para o cliente.
 */
function mensagemPedido(erro) {
  return erro?.constructor === Error ? erro.message : 'Não foi possível conferir o resultado. Tente novamente.';
}
const avisoRevisao=$('[data-aviso-revisao]');
const avisoRegistro=$('[data-aviso-registro]');
const avisoAtendimento=$('[data-aviso-atendimento]');
/**
 * Compara dados serializáveis na ordem recebida.
 * @param {*} a Primeiro valor.
 * @param {*} b Segundo valor.
 * @returns {boolean} Se as representações coincidem.
 */
const igual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

/**
 * Informa fechamento sem impedir a consulta do pedido.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function atualizarAvisoAtendimento() {
  const atual=geracao;
  avisoAtendimento.textContent='';
  try {
    const { aberta, aceitando }=await consultarSituacaoAtendimento();
    if(atual!==geracao || aberta!==false) return;
    avisoAtendimento.textContent=aceitando===false
      ? 'Novos pedidos estão temporariamente pausados. Seu carrinho ficará disponível para você voltar depois.'
      : 'A loja está fechada. Seu carrinho ficará disponível para você voltar no horário de atendimento.';
  } catch {
    // A revisão do pedido ainda consulta o atendimento no servidor.
  }
}

// Só guardamos a capacidade aleatória de consultar esta tentativa. Nome, endereço e
// comprovante permanecem na memória; o segredo nunca entra em URL ou mensagem.
/**
 * Guarda a identificação necessária para retomar o envio.
 * @returns {boolean} Se foi possível gravar.
 */
function guardarTentativa() {
  try { sessionStorage.setItem(chaveLocal,JSON.stringify(tentativa)); return true; }
  catch { return false; }
}
/**
 * Descarta tentativas incompletas ou inválidas.
 * @returns {?Object} Tentativa recuperável.
 */
function lerTentativa() {
  try {
    const t=JSON.parse(sessionStorage.getItem(chaveLocal));
    if (typeof t?.chave !== 'string' || !/^[a-f0-9-]{36}$/.test(t.chave) ||
        typeof t.segredo !== 'string' || !/^[a-f0-9]{64}$/.test(t.segredo) ||
        !['conta','visitante'].includes(t.identificacao)) return null;
    // Uma versão antiga pode ter outros campos. Nunca os repasse à API.
    const { chave, segredo, identificacao } = t;
    return { chave, segredo, identificacao, limpo: t.limpo === true, limpezaIniciada: t.limpezaIniciada === true };
  } catch { return null; }
}
/**
 * Controla os campos conforme a operação e a sessão.
 * @param {boolean} valor Indica operação em curso.
 * @returns {void}
 */
function bloquear(valor) {
  ocupado=valor;
  const aguardaSessao=['verificando','erro'].includes(sessao)
    || (identificacao==='conta' && sessao!=='autenticado');
  $('[data-campos]').disabled=valor || incerto || aguardaSessao;
  $('[data-revisar]').disabled=$('[data-campos]').disabled;
  $('[data-registrar]').disabled=valor || !revisao || incerto || aguardaSessao;
  $('[data-editar-pedido]').disabled=$('[data-registrar]').disabled;
  $('[data-retomar]').disabled=valor;
  form.setAttribute('aria-busy',String(valor));
}
/**
 * Descarta uma revisão quando os dados mudam.
 * @returns {void}
 */
function invalidar() {
  entrada=null;
  revisao=null;
  $('[data-revisao]').hidden=true;
  $('[data-resumo]').textContent='';
  avisoRevisao.textContent='';
  avisoRegistro.textContent='';
}
/**
 * Ajusta os campos à modalidade e ao pagamento escolhidos.
 * @returns {void}
 */
function atualizarCampos() {
  const entrega=campo('modalidade').value==='entrega';
  const conta=identificacao==='conta';
  const manual=entrega && (!conta || cadastrandoEndereco);
  $('[data-endereco]').hidden=!entrega;
  $('[data-salvos]').hidden=!entrega || !conta || !enderecos.length || cadastrandoEndereco;
  $('[data-endereco-manual]').hidden=!manual;
  $('[data-endereco-visitante]').hidden=!manual || conta;
  $('[data-salvar-endereco]').hidden=!conta;
  $('[data-cancelar-endereco]').hidden=!enderecos.length;
  $('[data-novo-endereco]').hidden=enderecos.length >= MAX_ENDERECOS;
  $('[data-limite-enderecos]').hidden=enderecos.length < MAX_ENDERECOS;
  $('[data-confirmar-endereco]').disabled=Boolean(enderecoConfirmado);
  $('[data-confirmar-endereco]').textContent=enderecoConfirmado?'Endereço confirmado':'Entregar neste endereço';
  for(const nome of Object.keys(camposEndereco)) {
    campo(nome).disabled=!manual;
    campo(nome).required=manual && !conta && !['complemento','referencia'].includes(nome);
  }
  $('[data-bandeira]').hidden=!['credito','debito'].includes(campo('forma').value);
  $('[data-dinheiro]').hidden=campo('forma').value!=='dinheiro';
  $('[data-troco]').hidden=campo('troco').value!=='sim';
}
for(const nome of bandeiras) campo('bandeira').add(new Option(nome,nome));
form.addEventListener('input',()=>{cepGeracao++; invalidar(); atualizarCampos();});
form.addEventListener('change',()=>{invalidar(); atualizarCampos();});
/**
 * Sugere o nome do cliente para a entrega.
 * @returns {void}
 */
function sugerirDestinatario() {
  if(identificacao==='visitante' && campo('modalidade').value==='entrega' && !campo('destinatario').value.trim()) {
    campo('destinatario').value=campo('nome').value.trim();
  }
}
campo('modalidade').addEventListener('change',sugerirDestinatario);
campo('nome').addEventListener('change',sugerirDestinatario);

/**
 * Busca contato e endereços para a visita atual.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function carregarConta() {
  const atual=geracao;
  $('[data-carregar-conta]').hidden=true;
  aviso('Carregando os dados da sua conta.');
  bloquear(true);
  try {
    const [conta, lista]=await Promise.all([solicitarAuth('conta'), solicitarAuth('enderecos')]);
    if(atual!==geracao) return;
    campo('nome').value=conta.nome; campo('telefone').value=conta.telefone || '';
    mostrarEnderecos(lista.enderecos);
    aviso(conta.telefone?'Confira seus dados e revise os valores.':'Cadastre seu WhatsApp em Minha conta antes de finalizar o pedido.');
  } catch(e) {
    if(atual===geracao) {
      $('[data-carregar-conta]').hidden=false;
      $('[data-endereco-aviso]').textContent='Não foi possível consultar seus endereços. Tente carregar os dados da conta novamente.';
      aviso(mensagemPedido(e));
    }
  }
  finally { if(atual===geracao) bloquear(false); }
}
/**
 * Monta as opções e prioriza a escolha anterior.
 * @param {Object[]} lista Endereços disponíveis.
 * @param {string} [selecionado] Identificador escolhido.
 * @returns {void}
 */
function mostrarEnderecos(lista, selecionado) {
  enderecos=lista;
  enderecosCarregados=true;
  cadastrandoEndereco=!lista.length;
  enderecoConfirmado=lista.find(e=>e.id===selecionado);
  campo('salvo').replaceChildren(...lista.map(e=>new Option(
    `${e.data.street}, ${e.data.number} · ${e.data.neighborhood}${e.is_primary?' (padrão)':''}`,e.id)));
  campo('salvo').value=selecionado ?? lista.find(e=>e.is_primary)?.id ?? lista[0]?.id ?? '';
  mostrarEnderecoSelecionado();
}
/**
 * Apresenta os dados do endereço escolhido.
 * @returns {void}
 */
function mostrarEnderecoSelecionado() {
  const dados=enderecos.find(e=>e.id===campo('salvo').value)?.data;
  $('[data-endereco-resumo]').textContent=dados ? [
    dados.recipient, `${dados.street}, ${dados.number}`, dados.complement,
    `${dados.neighborhood} · ${dados.city}/${dados.state}`, `CEP ${dados.postalCode}`,
    dados.reference && `Referência: ${dados.reference}`,
  ].filter(Boolean).join('\n') : '';
  $('[data-endereco-aviso]').textContent=enderecosCarregados && !enderecos.length
    ? 'Você não possui um endereço cadastrado. Cadastre um endereço para continuar com a entrega.'
    : '';
  atualizarCampos();
}
/**
 * Coleta os campos do endereço digitado.
 * @returns {Object} Valores informados.
 */
const lerEnderecoManual=()=>Object.fromEntries(Object.keys(camposEndereco).map(nome=>[nome,campo(nome).value]));
campo('salvo').addEventListener('change',()=>{
  enderecoConfirmado=undefined;
  mostrarEnderecoSelecionado();
});
campo('modalidade').addEventListener('change',()=>{
  if(enderecoConfirmado) $('[data-endereco-aviso]').textContent='';
  enderecoConfirmado=undefined;
  atualizarCampos();
});
$('[data-confirmar-endereco]').addEventListener('click',()=>{
  enderecoConfirmado=enderecos.find(e=>e.id===campo('salvo').value);
  $('[data-endereco-aviso]').textContent='Endereço confirmado para entrega.';
  atualizarCampos();
  campo('forma').focus();
});
$('[data-novo-endereco]').addEventListener('click',()=>{
  cadastrandoEndereco=true;
  enderecoConfirmado=undefined;
  invalidar();
  $('[data-endereco-aviso]').textContent='';
  atualizarCampos();
  campo('destinatario').focus();
});
$('[data-cancelar-endereco]').addEventListener('click',()=>{
  cepGeracao++;
  cadastrandoEndereco=false;
  mostrarEnderecoSelecionado();
  campo('salvo').focus();
});
$('[data-salvar-endereco]').addEventListener('click',async()=>{
  if(ocupado || sessao!=='autenticado' || !enderecosCarregados || !cadastrandoEndereco) return;
  const dados={...lerEnderecoManual(),padrao:!enderecos.length};
  const {dados:normalizados,erros}=validarEndereco(dados);
  const mensagem=$('[data-endereco-aviso]');
  for(const nome of Object.keys(camposEndereco)) campo(nome).setAttribute('aria-invalid',String(Boolean(erros[nome])));
  const primeiroErro=Object.keys(erros)[0];
  if(primeiroErro) {
    mensagem.textContent=erros[primeiroErro];
    campo(primeiroErro)?.focus();
    return;
  }
  const atual=geracao;
  cepGeracao++;
  bloquear(true);
  mensagem.textContent='Salvando endereço.';
  try {
    // A consulta inicial também recupera uma gravação cuja resposta se perdeu.
    let {enderecos:lista}=await solicitarAuth('enderecos');
    if(atual!==geracao) return;
    let salvo=lista.find(e=>mesmoEndereco(e.data,normalizados));
    if(!salvo) {
      await solicitarAuth('salvar-endereco',{...dados,padrao:!lista.length});
      if(atual!==geracao) return;
      ({enderecos:lista}=await solicitarAuth('enderecos'));
      if(atual!==geracao) return;
      salvo=lista.find(e=>mesmoEndereco(e.data,normalizados));
    }
    if(!salvo) throw new Error('Não foi possível confirmar o endereço salvo. Tente novamente.');
    mostrarEnderecos(lista,salvo.id);
    mensagem.textContent='Endereço salvo na sua conta e confirmado para entrega.';
    for(const nome of Object.keys(camposEndereco)) campo(nome).value='';
  } catch(e) {
    if(atual===geracao) mensagem.textContent=mensagemPedido(e);
  } finally {
    if(atual===geracao) {
      bloquear(false);
      if(enderecoConfirmado) campo('forma').focus();
    }
  }
});
/**
 * Remove os dados de entrega da conta anterior.
 * @returns {void}
 */
function limparEnderecos() {
  enderecos=[];
  enderecosCarregados=cadastrandoEndereco=false;
  enderecoConfirmado=undefined;
  campo('salvo').replaceChildren();
  for(const nome of Object.keys(camposEndereco)) campo(nome).removeAttribute('aria-invalid');
  mostrarEnderecoSelecionado();
}
$('[data-carregar-conta]').addEventListener('click',carregarConta);
$('[data-cep]').addEventListener('click',async()=>{
  const cep=campo('cep').value, atual=++cepGeracao, pagina=geracao;
  const mensagem=$('[data-cep-aviso]');
  if(!/^\d{8}$/.test(cep)) { mensagem.textContent='Informe os 8 números do CEP.'; return; }
  mensagem.textContent='Consultando CEP. Os campos continuam editáveis.';
  try {
    const resposta=await fetch(`/api/cep?cep=${cep}`,{cache:'no-store',signal:AbortSignal.timeout(12000)});
    const dados=await resposta.json();
    if(atual!==cepGeracao || pagina!==geracao) return;
    if(!resposta.ok) throw new Error();
    if(dados.erro) { mensagem.textContent='CEP não encontrado. Confira ou preencha manualmente.'; return; }
    for(const [nome,chave] of Object.entries({rua:'logradouro',bairro:'bairro',cidade:'localidade',uf:'uf'})) campo(nome).value=typeof dados[chave]==='string' ? dados[chave] : '';
    invalidar(); mensagem.textContent='Confira os dados. Você pode corrigir todos os campos.';
  } catch { if(atual===cepGeracao && pagina===geracao) mensagem.textContent='Consulta indisponível. Preencha o endereço manualmente.'; }
});
/**
 * Reúne os dados que o servidor vai revisar.
 * @returns {Object} Entrada do pedido.
 */
function lerEntrada() {
  const e={identificacao,nome:campo('nome').value,telefone:campo('telefone').value,modalidade:campo('modalidade').value,itens,observacoes:campo('observacoes').value,pagamento:{forma:campo('forma').value}};
  if(e.modalidade==='entrega') {
    if(identificacao==='conta' && !enderecoConfirmado) throw new Error('Confirme um endereço cadastrado para a entrega.');
    e.endereco=enderecoConfirmado
      ? Object.fromEntries(Object.entries(camposEndereco).map(([nome,[chave]])=>[nome,enderecoConfirmado.data[chave] || '']))
      : lerEnderecoManual();
    if(enderecoConfirmado) e.enderecoId=enderecoConfirmado.id;
  }
  if(['credito','debito'].includes(e.pagamento.forma)) e.pagamento.bandeira=campo('bandeira').value;
  if(e.pagamento.forma==='dinheiro') {
    e.pagamento.precisaTroco=campo('troco').value==='sim';
    if(e.pagamento.precisaTroco) {
      const valor=campo('trocoPara').value.trim();
      if(!/^\d{1,6}([,.]\d{1,2})?$/.test(valor)) throw new Error('Informe o valor para troco em reais, por exemplo 100,00.');
      e.pagamento.trocoPara=Math.round(Number(valor.replace(',','.'))*100);
    }
  }
  if(identificacao==='conta' && cupom) e.cupom=cupom;
  const resgate=lerResgate();
  if(resgate) e.resgate=resgate;
  return e;
}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(form.hidden || $('[data-campos]').disabled) return;
  if(campo('modalidade').value==='entrega' && identificacao==='conta' && !enderecoConfirmado) {
    avisoRevisao.textContent=!enderecosCarregados
      ? 'Tente carregar os dados da conta novamente para consultar seus endereços.'
      : cadastrandoEndereco
        ? 'Salve o endereço de entrega antes de revisar o pedido.'
        : 'Selecione e confirme o endereço de entrega antes de revisar o pedido.';
    return;
  }
  const atual=geracao; bloquear(true); invalidar();
  avisoRevisao.textContent='Conferindo os dados e valores do pedido.';
  try {
    entrada=lerEntrada();
    const resultado=await solicitarAuth('finalizar',{acao:'revisar',identificacao:entrada.identificacao,entrada});
    if(atual!==geracao) return;
    $('[data-resumo]').textContent=resumoPedido({dados:resultado.dados},false);
    revisao=resultado.revisao;
    avisoRevisao.textContent='';
    form.hidden=true;
    $('[data-revisao]').hidden=false;
    aviso('');
    $('#titulo-revisao').focus();
  } catch(e) {
    if(atual!==geracao) return;
    entrada=null;
    avisoRevisao.textContent=mensagemPedido(e);
  }
  finally { if(atual===geracao) bloquear(false); }
});
$('[data-editar-pedido]').addEventListener('click',()=>{
  invalidar();
  form.hidden=false;
  bloquear(false);
  campo('nome').focus();
});

// O carrinho pode ter recebido itens em outra página. Retira apenas as quantidades
// comprovadamente enviadas; uma falha de catálogo ou armazenamento preserva a seleção.
/**
 * Remove apenas os itens enviados após a confirmação.
 * @param {Object} pedido Pedido registrado.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function limparEnviados(pedido) {
  if(tentativa.limpo) { $('[data-limpeza]').textContent='Os itens registrados foram retirados do carrinho.'; return; }
  if(tentativa.limpezaIniciada) { $('[data-limpeza]').textContent='Confira o carrinho antes de outro pedido. A atualização anterior pode ter sido interrompida.'; return; }
  try {
    const pagina=geracao, acesso=tentativa;
    const catalogo=await carregarProdutos();
    if(pagina!==geracao || acesso!==tentativa) return;
    tentativa.limpezaIniciada=true;
    if(!guardarTentativa()) throw new Error();
    const atual=readSelection(catalogo);
    for(const enviado of pedido.dados.itens) {
      let restante=enviado.quantity;
      for(const item of atual) if(item.productId===enviado.productId && igual(item.selections,enviado.selections) && (item.notes || '')===enviado.notes) {
        const remover=Math.min(restante,item.quantity); item.quantity-=remover; restante-=remover;
      }
    }
    if(!saveSelection(atual.filter(i=>i.quantity>0))) throw new Error();
    tentativa.limpo=true; guardarTentativa();
    $('[data-limpeza]').textContent='Os itens registrados foram retirados do carrinho.';
  } catch { $('[data-limpeza]').textContent='O pedido está registrado, mas não foi possível atualizar o carrinho. Confira-o antes de fazer outro pedido.'; }
}
/**
 * Representa as etapas da modalidade escolhida.
 * @param {Object} pedido Pedido consultado.
 * @returns {void}
 */
function mostrarAndamento(pedido) {
  pedidoExibido=pedido;
  falhaAndamento.textContent='';
  const texto=`Situação atual: ${situacoesPedido[pedido.situacao] ?? 'Indisponível'}.`;
  if(situacaoPedido.textContent===texto) return;
  const etapas=[];
  for(let etapa='registrado'; etapa; [etapa]=proximasSituacoes(etapa,pedido.dados.modalidade)) {
    etapas.push(etapa);
  }
  const cancelado=pedido.situacao==='cancelado';
  if(cancelado) {
    const anterior=pedido.historico?.findLast(evento=>evento.situacao==='cancelado')?.anterior;
    etapas.splice(Math.max(1,etapas.indexOf(anterior)+1),etapas.length,'cancelado');
  }
  const atual=etapas.indexOf(pedido.situacao);
  etapasPedido.replaceChildren(...etapas.map((etapa,indice)=>{
    const item=document.createElement('li');
    item.textContent=situacoesPedido[etapa];
    if(indice<=atual) item.dataset.alcancada='';
    if(indice===atual) item.setAttribute('aria-current','step');
    return item;
  }));
  situacaoPedido.textContent=texto;
  $('[data-orientacao-envio]').hidden=pedido.situacao!=='registrado';
}
/**
 * Agenda a próxima consulta enquanto o acompanhamento estiver ativo.
 * @param {number} [atraso] Espera em milissegundos.
 * @returns {void}
 */
function agendarAndamento(atraso=intervaloAndamento) {
  clearTimeout(timerAndamento);
  if(document.hidden || resultado.hidden || !pedidoExibido || consultaAndamento
    || ['concluido','cancelado'].includes(pedidoExibido.situacao)) return;
  timerAndamento=setTimeout(atualizarAndamento,atraso);
}
/**
 * Consulta a situação preservando o último resultado em falhas temporárias.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function atualizarAndamento() {
  if(document.hidden || resultado.hidden) return;
  if(tentativa.identificacao==='conta' && sessao!=='autenticado') {
    agendarAndamento();
    return;
  }
  const consulta={};
  consultaAndamento=consulta;
  const { chave, segredo, identificacao }=tentativa;
  let proximaConsulta=intervaloAndamento;
  try {
    const { pedido }=await solicitarAuth('finalizar',{acao:'consultar',chave,segredo,identificacao});
    if(consultaAndamento!==consulta) return;
    if(!pedido || pedido.numero!==pedidoExibido.numero) throw new Error();
    if(pedido.situacao!==pedidoExibido.situacao) {
      $('[data-comprovante]').textContent=resumoPedido(pedido)+$('[data-comprovante]').textContent.slice(resumoPedido(pedidoExibido).length);
    }
    mostrarAndamento(pedido);
  } catch(erro) {
    if(consultaAndamento!==consulta) return;
    if(erro.status===429) proximaConsulta=60000;
    const mensagem='Não foi possível atualizar agora. Tentaremos novamente em instantes.';
    if(falhaAndamento.textContent!==mensagem) falhaAndamento.textContent=mensagem;
  } finally {
    if(consultaAndamento===consulta) {
      consultaAndamento=null;
      agendarAndamento(proximaConsulta);
    }
  }
}
/**
 * Encerra o acompanhamento e descarta a referência ao pedido.
 * @returns {void}
 */
function limparAndamento() {
  clearTimeout(timerAndamento);
  consultaAndamento=null;
  pedidoExibido=null;
  etapasPedido.replaceChildren();
  situacaoPedido.textContent='';
  falhaAndamento.textContent='';
}
document.addEventListener('visibilitychange',()=>agendarAndamento(0));

/**
 * Apresenta o comprovante após o registro.
 * @param {Object} pedido Pedido confirmado pelo servidor.
 * @param {boolean} [abrir] Indica abertura do WhatsApp.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function mostrarPedido(pedido, abrir=false) {
  const pagina=geracao;
  const comprovante = resumoPedido(pedido);
  incerto=false; form.hidden=true; $('[data-retomar]').hidden=true;
  $('[data-comprovante]').textContent=comprovante;
  // O benefício já foi consumido mesmo se a atualização do catálogo falhar.
  if (pedido.dados.cupom?.codigo === lerCupomPedido()) guardarCupomPedido('');
  removerCupomDaUrl();
  cupom='';
  invalidar();
  form.reset();
  limparEnderecos();
  itens=[];
  if(pedido.dados.resgate) {
    try {
      const {resultado}=await solicitarAuth('pontos');
      if(pagina!==geracao) return;
      $('[data-comprovante]').textContent+=`\nSaldo atual: ${formatarPontos(BigInt(resultado.saldo))} pontos.`;
    } catch { if(pagina!==geracao) return; $('[data-comprovante]').textContent+='\nResgate registrado. Consulte o saldo atualizado em Meus pontos.'; }
  }
  $('[data-orientacao-visitante]').hidden=tentativa.identificacao!=='visitante';
  mostrarAndamento(pedido);
  resultado.hidden=false;
  aviso('');
  agendarAndamento();
  const atual=geracao;
  await limparEnviados(pedido);
  // Navega na mesma aba após a gravação, sem depender de pop-up liberado pelo navegador.
  if(abrir && atual===geracao) location.assign(linkPedido(pedido));
}
$('[data-registrar]').addEventListener('click',async()=>{
  if(ocupado || !revisao || incerto) return;
  const atual=geracao;
  const segredo=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
  tentativa=tentativa ?? {chave:crypto.randomUUID(),segredo,identificacao:entrada.identificacao,limpo:false};
  if(tentativa.identificacao!==entrada.identificacao) { aviso('Mantenha a identificação da tentativa anterior para evitar duplicidade.'); return; }
  if(!guardarTentativa()) { avisoRegistro.textContent='Habilite o armazenamento desta aba antes de registrar o pedido.'; return; }
  incerto=true; bloquear(true);
  avisoRegistro.textContent='Registrando o pedido.';
  try {
    const r=await solicitarAuth('finalizar',{acao:'registrar',...tentativa,entrada,revisao});
    if(atual!==geracao) return;
    await mostrarPedido(r.pedido,true);
  } catch(e) {
    if(atual!==geracao) return;
    const motivo=mensagemPedido(e);
    aviso(motivo+' Consulte o resultado antes de tentar registrar novamente.');
    avisoRegistro.textContent=motivo+' Use “Consultar resultado da tentativa” para conferir o registro.';
    $('[data-retomar]').hidden=false;
    $('[data-retomar]').focus();
  } finally { if(atual===geracao) bloquear(false); }
});
/**
 * Consulta a tentativa anterior antes de permitir novo envio.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function retomar() {
  if(ocupado || !tentativa) return;
  if(tentativa.identificacao==='conta' && sessao!=='autenticado') {
    aviso('Entre na mesma conta para consultar o pedido.');
    return;
  }
  const atual=geracao; incerto=true; bloquear(true);
  try {
    const r=await solicitarAuth('finalizar',{acao:'consultar',...tentativa});
    if(atual!==geracao) return;
    if(r.pedido) await mostrarPedido(r.pedido);
    else {
      incerto=false;
      invalidar();
      // Só substitui o aviso se o formulário desta visita estiver pronto.
      if (!(await preparar()) || atual !== geracao) return;
      if(identificacao==='visitante') aviso('Nenhum registro encontrado para esta tentativa. Confira os dados e revise novamente.');
    }
  } catch(e) { if(atual===geracao) aviso(mensagemPedido(e)+' Nenhum novo pedido será enviado. Se necessário, entre na mesma conta para consultar.'); }
  finally { if(atual===geracao) bloquear(false); }
}
$('[data-retomar]').addEventListener('click',retomar);
$('[data-verificar-sessao]').addEventListener('click',()=>void iniciar());
$('[data-voltar-inicio]').addEventListener('click',evento=>{
  try { sessionStorage.removeItem(chaveLocal); }
  catch {
    evento.preventDefault();
    aviso('Não foi possível encerrar o acesso a esta tentativa.');
  }
});
/**
 * Separa erros da consulta do catálogo das falhas posteriores.
 * @param {boolean} [visitanteEscolhido] Indica escolha explícita de visitante.
 * @returns {Promise<boolean>} Se o formulário ficou disponível.
 */
async function preparar(visitanteEscolhido=false) {
  const atual=geracao;
  let produtos;
  // Só a consulta remota pode atribuir a falha ao catálogo.
  try {
    produtos=await carregarProdutos();
  } catch {
    if(atual===geracao) mostrarFalhaCatalogo();
    return false;
  }
  if(atual!==geracao) return false;
  try {
    return await prepararFormulario(produtos, visitanteEscolhido, atual);
  } catch {
    if(atual===geracao) {
      form.hidden=true;
      aviso('Não foi possível preparar a finalização. Recarregue a página para tentar novamente.');
    }
    return false;
  }
}

/**
 * Restaura itens e prepara os campos conforme a identificação.
 * @param {Object[]} produtos Catálogo atual.
 * @param {boolean} visitanteEscolhido Escolha explícita.
 * @param {number} atual Geração da visita.
 * @returns {Promise<boolean>} Se a visita ainda pode exibir o formulário.
 */
async function prepararFormulario(produtos, visitanteEscolhido, atual) {
  itens=readSelection(produtos);
  if(sessao==='verificando') await verificarSessao();
  if(atual!==geracao || !['autenticado','visitante','pendente'].includes(sessao)) return false;
  if(!tentativa && sessao!=='autenticado' && !visitanteEscolhido) {
    cupom='';
    guardarCupomPedido('');
    aviso('');
    escolha.hidden=false;
    return false;
  }
  identificacao=tentativa?.identificacao ?? (sessao==='autenticado'?'conta':'visitante');
  const conta=identificacao==='conta';
  const prepararResgate=await montarResgate(form,produtos,conta);
  if(atual!==geracao || (conta && sessao!=='autenticado')) return false;
  lerResgate=prepararResgate();
  escolha.hidden=true;
  $('[data-identificacao]').textContent=conta?'Pedido vinculado à sua conta.':'Pedido como visitante.';
  $('[data-retomar]').hidden=true;
  form.hidden=false; atualizarCampos(); bloquear(false);
  if(conta) await carregarConta();
  else aviso('Preencha os dados e revise os valores.');
  return atual===geracao && !form.hidden;
}
/**
 * Orienta a recarga quando o catálogo não está disponível.
 * @returns {void}
 */
function mostrarFalhaCatalogo() {
  aviso('Não foi possível carregar o catálogo. Recarregue a página; sua seleção foi preservada.');
}
$('[data-continuar-visitante]').addEventListener('click',async ()=>{
  if(escolha.hidden || !['visitante','pendente'].includes(sessao)) return;
  escolha.hidden=true;
  aviso('Preparando finalização.');
  const atual=geracao;
  if(await preparar(true) && atual===geracao && identificacao==='visitante' && !form.hidden) campo('nome').focus();
});
/**
 * Confere a sessão antes de retomar ou iniciar a finalização.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function iniciar() {
  inicializado=false;
  escolha.hidden=true;
  const atual=geracao;
  await verificarSessao();
  if(atual!==geracao) return;
  if(!['autenticado','visitante','pendente'].includes(sessao)) return;
  inicializado=true;
  const codigoUrl=normalizarCodigo(new URLSearchParams(location.search).get('cupom'));
  const conta=sessao==='autenticado';
  cupom=conta ? codigoUrl || lerCupomPedido() : '';
  // Se não for possível salvar o código, a URL ainda permite recarregar a revisão.
  if(!codigoUrl || !conta || guardarCupomPedido(codigoUrl)) removerCupomDaUrl();
  tentativa=lerTentativa();
  identificacao=tentativa?.identificacao;
  $('[data-entrar]').hidden=!tentativa || conta;
  if(tentativa) {
    incerto=true; $('[data-retomar]').hidden=false;
    await retomar();
  }
  else if(conta) {
    await preparar();
  } else {
    aviso('');
    escolha.hidden=false;
  }
}
// Oculta e limpa conteúdo pessoal no histórico. Respostas de uma visita anterior são ignoradas.
window.addEventListener('pagehide',()=>{
  geracao++; cepGeracao++; ocupado=false; cupom=''; tentativa=null; invalidar(); itens=[]; enderecos=[];
  inicializado=false; identificacao=undefined;
  escolha.hidden=true;
  $('[data-entrar]').hidden=true;
  limparEnderecos();
  lerResgate=()=>null;
  form.reset(); form.hidden=true;
  $('[data-resultado]').hidden=true; $('[data-revisao]').hidden=true;
  limparAndamento();
  $('[data-comprovante]').textContent=''; $('[data-resumo]').textContent='';
});
window.addEventListener('pageshow',e=>{
  if(e.persisted) {
    void iniciar();
    void atualizarAvisoAtendimento();
  }
});
// A conta pode ser encerrada em outra aba enquanto esta tela está aberta.
// Ocultamos os dados durante a consulta e recuperamos o pedido pela API após validar a sessão.
observarSessao(estado=>{
  sessao=estado.tipo;
  $('[data-verificar-sessao]').hidden=estado.tipo!=='erro';
  const semConta=['visitante','pendente'].includes(sessao);
  $('[data-entrar]').hidden=!semConta || (!tentativa && identificacao!=='conta');
  if(semConta) cupom='';
  if(!inicializado) {
    aviso(sessao==='erro'?estado.mensagem:'Preparando finalização.');
    return;
  }
  bloquear(ocupado);
  if(sessao==='verificando') return;
  if(sessao==='autenticado') {
    if(!tentativa && !identificacao) {
      geracao++;
      void iniciar();
    } else if(form.hidden && !revisao && $('[data-resultado]').hidden && identificacao==='conta' && !ocupado) void iniciar();
    else if(identificacao==='visitante' && !tentativa && (!form.hidden || revisao)) {
      geracao++; cepGeracao++; invalidar();
      form.hidden=true;
      void iniciar();
    }
    return;
  }
  if(sessao==='erro') {
    escolha.hidden=true;
    aviso(estado.mensagem);
  }
  if(identificacao!=='conta') return;
  geracao++; cepGeracao++; ocupado=false; invalidar();
  form.hidden=true; $('[data-resultado]').hidden=true;
  limparAndamento();
  $('[data-comprovante]').textContent='';
  form.reset(); limparEnderecos();
  aviso(sessao==='erro'?estado.mensagem:'Entre novamente na mesma conta para continuar ou recuperar o pedido registrado.');
});
void iniciar();
void atualizarAvisoAtendimento();
