/** Coordena as abas, as consultas e as ações do painel administrativo. */
import "../components/campo-senha.js";
import { carregarCampanhas, limparCampanhas, iniciarSuspensaoCupons } from './campanhas.js';
import { iniciarAtendimento, preencherAtendimento, limparAtendimento } from './atendimento-administrativo.js';
import { iniciarEntrega, preencherEntrega, limparEntrega } from './entrega-administrativa.js';
import { iniciarOpcoes, preencherOpcoes, limparOpcoes } from './opcoes-administrativas.js';
import { iniciarCadastroProdutos, preencherCadastroProdutos, limparCadastroProdutos, produtoArquivado } from './cadastro-produtos-administrativo.js';
import { iniciarPromocoes, preencherPromocoes, limparPromocoes } from './promocoes-administrativas.js';
import { iniciarPremios, preencherPremios, limparPremios } from './premios-administrativos.js';
import { carregarProdutos } from './catalogo-remoto.js';
import { solicitarAuth, encerrarSessao } from './sessao.js';
import { dinheiro } from './mensagem-pedido.js';
import { situacoesPedido, proximasSituacoes, precoEmCentavos } from './regras-administracao.js';

/**
 * Busca um elemento do painel.
 * @param {string} seletor Seletor CSS.
 * @returns {?Element} Elemento encontrado.
 */
const $ = seletor => document.querySelector(seletor);
/**
 * Exibe texto simples no painel.
 * @param {string} seletor Destino.
 * @param {*} valor Conteúdo.
 * @param {Node} [raiz] Raiz de busca.
 */
const texto = (seletor, valor, raiz = document) => { raiz.querySelector(seletor).textContent = valor ?? ''; };
/**
 * Formata um instante no fuso da loja.
 * @param {string} valor Data do servidor.
 * @returns {string} Data local.
 */
const data = valor => new Date(valor).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
/**
 * Define a data inicial dos filtros.
 * @returns {string} Dia da loja.
 */
const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const conteudo = $('[data-admin-conteudo]'), acesso = $('[data-admin-acesso]');
const detalhes = $('[data-admin-detalhes]'), confirmacao = $('[data-admin-confirmacao]');
const listaAbas = $('[data-admin-abas]');
if (!listaAbas) throw new Error("Falta a lista de abas administrativas.");
const abas = [...listaAbas.querySelectorAll('[role="tab"]')];
if (!abas.length) throw new Error("Nenhuma aba administrativa encontrada.");
let abaAtiva = abas[0];
let verificandoAcesso = false;
let geracao = 0, pagina = 0, paginaAuditoria = 0, papel, ocupado = false, pendente, produtos = [], equipe = [];
let atualizando = false, inicializado = false;
let maisPedidos = false, maisAuditoria = false;

/**
 * Sincroniza o painel visível e a navegação por teclado.
 * @param {HTMLElement} aba Aba escolhida.
 */
function selecionarAba(aba) {
  abaAtiva = aba;
  for (const botao of abas) {
    const ativa = botao === aba;
    botao.setAttribute('aria-selected', String(ativa));
    botao.tabIndex = ativa ? 0 : -1;
    document.getElementById(botao.getAttribute('aria-controls')).hidden = !ativa;
  }
}

listaAbas.addEventListener('click', evento => {
  const aba = evento.target.closest('[role="tab"]');
  if (!aba || aba.hidden) return;
  selecionarAba(aba);
  aba.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
});

listaAbas.addEventListener('keydown', evento => {
  const disponiveis = abas.filter(aba => !aba.hidden);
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
  aba.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
});

// Dados pessoais ficam somente na memória e são removidos ao ocultar ou sair da página.
/** Invalida consultas e remove dados pessoais ao abandonar a visita. */
function limpar() {
  limparCampanhas();
  limparAtendimento();
  limparEntrega();
  limparOpcoes();
  limparCadastroProdutos();
  limparPromocoes();
  limparPremios();
  geracao++; verificandoAcesso = false; papel = null; inicializado = false; atualizando = false;
  ocupado = false;
  conteudo.hidden = true;
  detalhes.close(); confirmacao.close(); pendente = null;
  produtos = []; equipe = [];
  $('#busca-produtos').value = '';
  $('#situacao-produtos').value = '';
  texto('[data-admin-produtos-mensagem]', '');
  for (const s of ['[data-admin-pedidos]','[data-admin-produtos]','[data-admin-equipe]','[data-admin-auditoria]','[data-admin-resumo]','[data-detalhes-itens]','[data-detalhes-historico]','[data-detalhes-acoes]']) $(s).replaceChildren();
  for (const elemento of document.querySelectorAll('[data-admin-identidade], [data-admin-permissao], [data-detalhes-numero], [data-detalhes-nome], [data-detalhes-whatsapp], [data-detalhes-endereco], [data-detalhes-observacao], [data-confirmacao-resumo]')) elemento.textContent = '';
  $('[data-admin-confirmar-formulario]').reset();
  $('[data-admin-equipe-formulario]').reset();
  $('[data-admin-login]').reset();
  $('#senha-equipe').type = 'password';
    for (const campo of ['cupom','situacao','data','modalidade','subtotal','taxa','total','pagamento','troco']) texto(`[data-detalhes-${campo}]`, '');
}
/**
 * Limpa dados restritos e decide quais opções de recuperação mostrar.
 * @param {Error} e Falha recebida.
 * @param {Object} [opcoes] Preferências de aviso e nova tentativa.
 */
function erro(e, { silencioso = false, tentar = false } = {}) {
  limpar(); acesso.hidden = false; bloquear(false);
  $('[data-admin-erro]').hidden = silencioso;
  texto('[data-admin-erro]', silencioso ? '' : e.message);
  $('[data-admin-tentar]').hidden = !tentar;
}
/**
 * Evita ações concorrentes e restaura os limites da paginação.
 * @param {boolean} valor Indica operação em curso.
 */
function bloquear(valor) {
  ocupado = valor;
  for (const campo of document.querySelectorAll('fieldset, button:not([role="tab"]), [data-admin-busca-produtos], #situacao-produtos, [data-produto-precos] input, [data-opcoes-produto], [data-opcoes-grupo]')) campo.disabled = valor;
  conteudo.setAttribute('aria-busy', String(valor));
  if (!valor) {
    for(const botao of document.querySelectorAll('[data-produto-alterar]'))botao.disabled=produtoArquivado(botao.dataset.produtoId);
    $('[data-admin-anterior]').disabled = pagina === 0;
    $('[data-admin-proxima]').disabled = !maisPedidos;
    $('[data-auditoria-anterior]').disabled = paginaAuditoria === 0;
    $('[data-auditoria-proxima]').disabled = !maisAuditoria;
  }
}
/**
 * Extrai o resultado da ação administrativa.
 * @param {string} acao Operação solicitada.
 * @param {Object} [dados] Parâmetros da operação.
 * @returns {Promise<*>} Resultado do servidor.
 */
async function api(acao, dados = {}) {
  const { resultado } = await solicitarAuth('administracao', { acao, ...dados });
  return resultado;
}
/**
 * Lê o intervalo do filtro de pedidos.
 * @returns {Object} Datas de início e fim.
 */
function periodo() { return { inicio: $('#pedidos-inicio').value, fim: $('#pedidos-fim').value }; }
/**
 * Mantém a data original disponível para leitura automática.
 * @param {HTMLTimeElement} elemento Destino.
 * @param {string} valor Instante original.
 */
function tempo(elemento, valor) { elemento.dateTime = valor; elemento.textContent = data(valor); }

/**
 * Atualiza pedidos e resumo da página vigente.
 * @param {number} [versao] Geração da consulta.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function carregarPedidos(versao = geracao) {
  const pedidos = await api('pedidos', { ...periodo(), situacao: $('#pedidos-situacao').value, pagina });
  if (versao !== geracao) return;
  maisPedidos = pedidos.length > 50;
  const lista = $('[data-admin-pedidos]'); lista.replaceChildren();
  for (const pedido of pedidos.slice(0,50)) {
    const item = $('#modelo-admin-pedido').content.cloneNode(true);
    texto('[data-pedido-numero]', '#' + pedido.numero, item);
    texto('[data-pedido-cliente]', pedido.nome, item);
    texto('[data-pedido-situacao]', situacoesPedido[pedido.situacao], item);
    texto('[data-pedido-modalidade]', pedido.modalidade === 'entrega' ? 'Entrega' : 'Retirada', item);
    texto('[data-pedido-total]', dinheiro(pedido.total), item);
    tempo(item.querySelector('time'), pedido.criadoEm);
    item.querySelector('article').dataset.situacao = pedido.situacao;
    item.querySelector('button').disabled = false;
    item.querySelector('button').addEventListener('click', () => void abrirPedido(pedido.numero));
    lista.append(item);
  }
  $('[data-admin-pedidos-vazio]').hidden = pedidos.length > 0;
  $('[data-admin-anterior]').disabled = pagina === 0;
  $('[data-admin-proxima]').disabled = pedidos.length <= 50;
  texto('[data-admin-pagina]', `Página ${pagina + 1}`);
  if (papel === 'admin') {
    const resumo = await api('resumo', periodo());
    if (versao !== geracao) return;
    const dl = $('[data-admin-resumo]'); dl.replaceChildren();
    for (const [titulo,valor] of [['Pedidos no período',resumo.quantidade],['Em andamento',resumo.andamento],['Concluídos',resumo.concluidos],['Cancelados',resumo.cancelados],['Valor dos pedidos concluídos',dinheiro(resumo.valorConcluidos)]]) {
      const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = titulo; dd.textContent = valor; dl.append(dt,dd);
    }
  }
}
/** Filtra os produtos já carregados sem consultar o servidor. */
function renderizarProdutos() {
  const busca = $('#busca-produtos').value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  const lista = $('[data-admin-produtos]'); lista.replaceChildren();
  const filtrados = produtos.filter(p => p.nome.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().includes(busca));
  const situacao = $('#situacao-produtos').value;
  const visiveis = filtrados.filter(p => !situacao || p.disponivel === (situacao === 'disponivel'));
  for (const produto of visiveis) {
    const item = $('#modelo-admin-produto').content.cloneNode(true);
    texto('[data-produto-nome]', produto.nome, item);
    texto('[data-produto-disponibilidade]', produto.disponivel ? 'Disponível' : 'Indisponível', item);
    item.querySelector('article').dataset.disponivel = String(produto.disponivel);
    const botao = item.querySelector('button'); botao.disabled = false;
    botao.textContent = produto.disponivel ? 'Pausar vendas' : 'Reativar vendas';
    botao.setAttribute('aria-label', `${botao.textContent}: ${produto.nome}`);
    botao.dataset.produtoId=produto.id;
    if(produtoArquivado(produto.id)){botao.disabled=true;botao.textContent='Produto arquivado';texto('[data-produto-disponibilidade]','Arquivado',item);}
    botao.addEventListener('click', () => preparar({ acao:'disponibilidade', id:produto.id, anterior:produto.disponivel, disponivel:!produto.disponivel }, `${botao.textContent}: ${produto.nome}?`));
    // Cada tamanho que substitui o preço base tem seu próprio valor comercial.
    for (const alvo of produto.precos ?? []) {
      const form = document.createElement('form'), label = document.createElement('label');
      const input = document.createElement('input'), revisar = document.createElement('button');
      const aviso = document.createElement('p'); aviso.setAttribute('role','alert');
      label.textContent = `${alvo.nome} — atual: ${dinheiro(alvo.preco)}. Novo preço (R$)`;
      input.type = 'text'; input.inputMode = 'decimal'; input.required = true; input.maxLength = 11;
      input.value = (alvo.preco/100).toFixed(2).replace('.',',');
      revisar.type = 'submit'; revisar.textContent = 'Revisar preço';
      revisar.setAttribute('aria-label', `Revisar preço: ${produto.nome}, ${alvo.nome}`);
      label.append(input); form.append(label,revisar,aviso);
      form.addEventListener('submit', e => {
        e.preventDefault(); if (ocupado || atualizando) return;
        try {
          const preco = precoEmCentavos(input.value);
          if (preco === alvo.preco) throw new Error('O preço informado é igual ao atual.');
          aviso.textContent = '';
          preparar({acao:'preco',id:produto.id,versao:produto.versao,grupo:alvo.grupo,opcao:alvo.opcao,anterior:alvo.preco,preco},
            `${produto.nome} — ${alvo.nome}: alterar de ${dinheiro(alvo.preco)} para ${dinheiro(preco)}? Pedidos registrados mantêm seus valores.`);
        } catch (e) { aviso.textContent = e.message; input.focus(); }
      });
      item.querySelector('[data-produto-precos]').append(form);
    }
    lista.append(item);
  }
  texto('[data-admin-produtos-mensagem]', produtos.length
    ? `${visiveis.length} de ${produtos.length} produto(s) encontrado(s).${visiveis.length ? '' : ' Altere a busca ou a situação de venda.'}`
    : 'Nenhum produto cadastrado.');
}
/**
 * Confere a geração após cada consulta antes de atualizar o painel.
 * @param {number} versao Geração que iniciou a carga.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function carregarAdministracao(versao) {
  const [premios,catalogo]=await Promise.all([api('premios'),carregarProdutos()]);if(versao!==geracao)return;preencherPremios(premios,catalogo);
  const ofertas=await api('promocoes');if(versao!==geracao)return;preencherPromocoes(ofertas);
  const cadastros=await api('cadastro_produtos');
  if(versao!==geracao)return;
  preencherCadastroProdutos(cadastros);
  const opcoes=await api('opcoes');
  if(versao!==geracao)return;
  preencherOpcoes(opcoes);
  const areas = await api('areas_entrega');
  if(versao!==geracao) return;
  preencherEntrega(areas);
  const atendimento = await api('atendimento');
  if (versao !== geracao) return;
  preencherAtendimento(atendimento);
  // Uma resposta antiga não pode nem limpar os produtos de uma visita mais recente.
  const novosProdutos = await api('produtos');
  if (versao !== geracao) return;
  produtos = novosProdutos;
  renderizarProdutos();
  const resultado = await api('equipe');
  if (versao !== geracao) return;
  equipe = resultado;
  const lista = $('[data-admin-equipe]'); lista.replaceChildren();
  for (const pessoa of equipe) {
    const li = document.createElement('li');
    li.textContent = `${pessoa.nome || pessoa.email} · ${pessoa.email} · ${pessoa.permissao === 'admin' ? 'Administrador' : 'Funcionário'} · Identificador: ${pessoa.conta}`;
    lista.append(li);
  }
  await carregarAuditoria(versao);
}
/**
 * Exibe uma página de operações administrativas.
 * @param {number} [versao] Geração da consulta.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function carregarAuditoria(versao = geracao) {
  const eventos = await api('auditoria', { pagina:paginaAuditoria });
  if (versao !== geracao) return;
  maisAuditoria = eventos.length > 50;
  const lista = $('[data-admin-auditoria]'); lista.replaceChildren();
  for (const evento of eventos.slice(0,50)) {
    const item = document.createElement('li'), p = document.createElement('p'), t = document.createElement('time'), dados = document.createElement('p');
    p.textContent = `${evento.acao} · ${evento.autor}`; tempo(t,evento.criadoEm);
    dados.textContent = JSON.stringify(evento.dados); lista.append(item); item.append(p,t,dados);
  }
  $('[data-auditoria-anterior]').disabled = paginaAuditoria === 0;
  $('[data-auditoria-proxima]').disabled = eventos.length <= 50;
  texto('[data-auditoria-pagina]', `Página ${paginaAuditoria + 1}${eventos.length ? '' : ' · Nenhuma operação encontrada'}`);
}
/**
 * Inicia uma nova geração para descartar respostas da carga anterior.
 * @param {boolean} [aposLogin] Permite informar uma recusa após login explícito.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function carregar(aposLogin = false) {
  if (ocupado || atualizando || document.hidden) return;
  atualizando = true;
  const versao = ++geracao;
  verificandoAcesso = false;
  $('[data-admin-erro]').hidden = true; $('[data-admin-tentar]').hidden = true;
  texto('[data-admin-mensagem]', 'Verificando acesso e consultando pedidos.');
  bloquear(true);
  try {
    const sessao = await api('sessao');
    if (versao !== geracao) return;
    papel = sessao.permissao;
    acesso.hidden = true; conteudo.hidden = false;
    texto('[data-admin-identidade]', `Conta: ${sessao.conta}`);
    texto('[data-admin-permissao]', papel === 'admin' ? 'Administrador' : 'Funcionário · operação de pedidos');
    for (const aba of abas) aba.hidden = aba.hasAttribute('data-admin-exclusivo') && papel !== 'admin';
    selecionarAba(abaAtiva.hidden ? abas[0] : abaAtiva);
    await carregarPedidos(versao);
    if (versao !== geracao) return;
    if (papel === 'admin') { await carregarAdministracao(versao); if(versao===geracao) await carregarCampanhas(); }
    if (versao !== geracao) return;
    inicializado = true;
    texto('[data-admin-mensagem]', 'Dados atualizados. Use Atualizar pedidos para consultar novas alterações.');
  } catch(e) {
    if (versao === geracao) {
      const acessoNegado = [401, 403].includes(e.status);
      erro(e, { silencioso: acessoNegado && !aposLogin, tentar: !acessoNegado });
    }
  }
  finally { if (versao === geracao) { if (ocupado) bloquear(false); atualizando = false; } }
}
/**
 * Consulta os detalhes sem misturar visitas diferentes.
 * @param {number} numero Número do pedido.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function abrirPedido(numero) {
  if (ocupado || atualizando) return;
  const versao = geracao; bloquear(true);
  try {
    const pedido = await api('detalhes', { numero });
    if (versao !== geracao) return;
    preencherDetalhes(pedido); detalhes.showModal();
  } catch(e) { if (versao === geracao) erro(e); }
  finally { if (versao === geracao) { bloquear(false); $('[data-admin-anterior]').disabled = pagina === 0; } }
}
/**
 * Monta os dados e as ações disponíveis do pedido.
 * @param {Object} pedido Detalhes autorizados.
 */
function preencherDetalhes(pedido) {
  const d = pedido.dados;
  texto('[data-detalhes-cupom]', d.cupom ? `${d.cupom.codigo}: ${dinheiro(d.cupom.desconto)}` : 'Sem cupom');
  texto('[data-detalhes-numero]', '#' + pedido.numero);
  texto('[data-detalhes-situacao]', situacoesPedido[pedido.situacao]);
  $('[data-detalhes-situacao]').dataset.situacao = pedido.situacao;
  tempo($('[data-detalhes-data]'), pedido.criadoEm);
  texto('[data-detalhes-nome]', d.nome); texto('[data-detalhes-whatsapp]', d.telefone);
  texto('[data-detalhes-modalidade]', d.modalidade === 'entrega' ? 'Entrega' : 'Retirada');
  const endereco = $('[data-detalhes-endereco]'); endereco.hidden = !d.endereco;
  endereco.textContent = d.endereco ? Object.values(d.endereco).filter(Boolean).join(' · ') : '';
  texto('[data-detalhes-observacao]', d.observacoes || 'Nenhuma observação geral.');
  for (const campo of ['subtotal','taxa','total']) texto(`[data-detalhes-${campo}]`, dinheiro(d[campo]));
  texto('[data-detalhes-pagamento]', `${d.pagamento.forma}${d.pagamento.bandeira ? ' · ' + d.pagamento.bandeira : ''}`);
  texto('[data-detalhes-troco]', d.pagamento.precisaTroco ? 'Para ' + dinheiro(d.pagamento.trocoPara) : 'Não solicitado');
  const itens = $('[data-detalhes-itens]'); itens.replaceChildren();
  if(d.resgate) {
    const premio=document.createElement('li');
    premio.textContent=`Prêmio: ${d.resgate.nome} — ${d.resgate.produto} — ${d.resgate.description || 'Sem opções'} — ${d.resgate.pontos} pontos utilizados.${pedido.situacao==='cancelado'?' Pontos devolvidos.':''}`;
    itens.append(premio);
  }
  for (const i of d.itens) {
    const item = $('#modelo-admin-item').content.cloneNode(true);
    for (const [campo,valor] of [['nome',i.nome],['quantidade',i.quantity],['unitario',dinheiro(i.price)],['total',dinheiro(i.price*i.quantity)]]) texto(`[data-item-${campo}]`,valor,item);
    const opcoes = document.createElement('li'); opcoes.textContent = i.description || 'Sem opções'; item.querySelector('[data-item-opcoes]').append(opcoes);
    texto('[data-item-observacao]',i.notes,item); item.querySelector('[data-item-observacao]').hidden = !i.notes; itens.append(item);
  }
  const historico = $('[data-detalhes-historico]'); historico.replaceChildren();
  const registro = document.createElement('li'); registro.textContent = `Registrado no site · ${data(pedido.criadoEm)}`; historico.append(registro);
  for (const evento of pedido.historico) {
    const item = $('#modelo-admin-evento').content.cloneNode(true);
    texto('[data-evento-descricao]', `${situacoesPedido[evento.anterior]} → ${situacoesPedido[evento.situacao]}`, item);
    texto('[data-evento-autor]', `Equipe: ${evento.autor}`, item); tempo(item.querySelector('time'),evento.criadoEm);
    texto('[data-evento-motivo]',evento.motivo,item); item.querySelector('[data-evento-motivo]').hidden = !evento.motivo;
    historico.append(item);
  }
  const acoes = $('[data-detalhes-acoes]'); acoes.replaceChildren();
  for (const situacao of proximasSituacoes(pedido.situacao,d.modalidade)) {
    const botao = document.createElement('button'); botao.type = 'button'; botao.dataset.situacao = situacao; botao.textContent = situacoesPedido[situacao];
    botao.addEventListener('click', () => preparar({ acao:'situacao', numero:pedido.numero, versao:pedido.versao, situacao, motivo:'' }, `Pedido #${pedido.numero}: ${situacoesPedido[situacao]}?`)); acoes.append(botao);
  }
}
/**
 * Guarda a operação até a confirmação do usuário.
 * @param {Object} operacao Dados da alteração.
 * @param {string} resumo Explicação apresentada.
 */
function preparar(operacao, resumo) {
  if (ocupado || atualizando) return;
  pendente = { ...operacao, chave:crypto.randomUUID() };
  $('[data-admin-confirmar-formulario]').reset();
  $('[data-confirmacao-motivo]').hidden = operacao.situacao !== 'cancelado';
  $('#motivo-cancelamento').required = operacao.situacao === 'cancelado';
  $('[data-confirmacao-erro]').hidden = true;
  $('[data-confirmacao-conflito]').hidden = true;
  $('[data-confirmacao-processando]').hidden = true;
  $('#motivo-cancelamento').disabled = false;
  confirmacao.querySelector('[type="submit"]').textContent = 'Confirmar alteração';
  texto('[data-confirmacao-resumo]',resumo); confirmacao.showModal();
}
// Uma resposta perdida conserva a mesma chave e o mesmo conteúdo para repetir
// a consulta/escrita idempotente, sem avançar duas situações nem duplicar eventos.
$('[data-admin-confirmar-formulario]').addEventListener('submit', async e => {
  e.preventDefault(); if (ocupado || !pendente) return;
  if (!pendente.enviada && pendente.situacao === 'cancelado') pendente.motivo = $('#motivo-cancelamento').value.trim();
  const { enviada, ...operacao } = pendente; pendente.enviada = true;
  const versao = geracao; bloquear(true);
  $('[data-confirmacao-processando]').hidden = false;
  $('[data-confirmacao-erro]').hidden = true;
  try {
    await api(operacao.acao, Object.fromEntries(Object.entries(operacao).filter(([k]) => k !== 'acao')));
    if (versao !== geracao) return;
    confirmacao.close(); detalhes.close(); pendente = null;
    texto('[data-admin-mensagem]', 'Alteração confirmada pelo servidor. Atualizando os dados.');
    bloquear(false); await carregar();
  } catch(e) {
    if (versao !== geracao) return;
    if ([401,403].includes(e.status)) erro(e);
    else {
      texto('[data-confirmacao-erro]', `${e.message}${!e.status ? ' Você pode repetir a mesma operação com segurança.' : ''}`);
      $('[data-confirmacao-erro]').hidden = false;
      $('[data-confirmacao-conflito]').hidden = e.status !== 409;
      if (!e.status) confirmacao.querySelector('[type="submit"]').textContent = 'Conferir resultado da operação';
      if (e.status) pendente = null;
    }
  } finally {
    if (versao === geracao) {
      bloquear(false); $('[data-confirmacao-processando]').hidden = true;
      $('#motivo-cancelamento').disabled = Boolean(pendente?.enviada);
      if (!pendente && confirmacao.open) confirmacao.querySelector('[type="submit"]').disabled = true;
    }
  }
});
$('[data-admin-login]').addEventListener('submit', async e => {
  e.preventDefault(); if (ocupado || atualizando) return;
  bloquear(true); const versao = geracao;
  try {
    await solicitarAuth('entrar', { email:$('#usuario-equipe').value, senha:$('#senha-equipe').value });
    if (versao !== geracao) return;
    $('#senha-equipe').value = ''; bloquear(false); await carregar(true);
  } catch(e) { if (versao === geracao) erro(e); }
  finally { if (versao === geracao) bloquear(false); }
});

$('[data-admin-sair]').addEventListener('click', async () => {
  if (ocupado) return;
  limpar(); acesso.hidden = false; bloquear(true);
  const versao = geracao;
  try {
    await encerrarSessao();
    if (versao !== geracao) return;
    $('[data-admin-erro]').hidden = true;
    $('[data-admin-tentar]').hidden = true;
    $('[data-admin-repetir-saida]').hidden = true;
  } catch(e) {
    if (versao !== geracao) return;
    erro(e);
    $('[data-admin-repetir-saida]').hidden = false;
  }
  finally { if (versao === geracao) bloquear(false); }
});
$('[data-admin-repetir-saida]').addEventListener('click', () => $('[data-admin-sair]').click());
$('[data-admin-filtros]').addEventListener('submit', e => { e.preventDefault(); pagina = 0; void carregar(); });
$('[data-admin-hoje]').addEventListener('click', () => { $('#pedidos-inicio').value = hoje(); $('#pedidos-fim').value = hoje(); pagina = 0; void carregar(); });
for (const s of ['[data-admin-atualizar]','[data-admin-tentar]']) $(s).addEventListener('click', () => void carregar());
$('[data-admin-anterior]').addEventListener('click', () => { pagina = Math.max(0,pagina-1); void carregar(); });
$('[data-admin-proxima]').addEventListener('click', () => { pagina++; void carregar(); });
$('#busca-produtos').addEventListener('input',renderizarProdutos);
$('#situacao-produtos').addEventListener('change',renderizarProdutos);
iniciarAtendimento(preparar);
iniciarEntrega(preparar);
iniciarOpcoes(preparar);
iniciarCadastroProdutos(preparar);
iniciarPromocoes(preparar);
iniciarPremios(preparar);
$('[data-premio-atualizar]').addEventListener('click',async()=>{
 if(ocupado || atualizando || papel!=='admin')return;
 const versao=geracao;bloquear(true);
 try{const [premios,catalogo]=await Promise.all([api('premios'),carregarProdutos()]);if(versao===geracao)preencherPremios(premios,catalogo);}
 catch(e){if(versao===geracao)erro(e);}
 finally{if(versao===geracao)bloquear(false);}
});
iniciarSuspensaoCupons(preparar);
$('[data-promocao-atualizar]').addEventListener('click',async()=>{
 if(ocupado || atualizando || papel!=='admin')return;
 const versao=geracao;bloquear(true);
 try{const ofertas=await api('promocoes');if(versao===geracao)preencherPromocoes(ofertas);}
 catch(e){if(versao===geracao)erro(e);}
 finally{if(versao===geracao)bloquear(false);}
});
$('[data-cadastro-produto-atualizar]').addEventListener('click',async()=>{
  if(ocupado || atualizando || papel!=='admin')return;
  const versao=geracao;bloquear(true);
  try{const dados=await api('cadastro_produtos');if(versao===geracao){preencherCadastroProdutos(dados);renderizarProdutos();}}
  catch(e){if(versao===geracao)erro(e);}
  finally{if(versao===geracao)bloquear(false);}
});
$('[data-opcoes-atualizar]').addEventListener('click',async()=>{
  if(ocupado || atualizando || papel!=='admin')return;
  const versao=geracao;bloquear(true);
  try{const dados=await api('opcoes');if(versao===geracao)preencherOpcoes(dados);}
  catch(e){if(versao===geracao)erro(e);}
  finally{if(versao===geracao)bloquear(false);}
});
$('[data-entrega-atualizar]').addEventListener('click',async()=>{
  if(ocupado || atualizando || papel!=='admin') return;
  const versao=geracao;bloquear(true);
  try{const areas=await api('areas_entrega');if(versao===geracao)preencherEntrega(areas);}
  catch(e){if(versao===geracao)erro(e);}
  finally{if(versao===geracao)bloquear(false);}
});
$('[data-atendimento-atualizar]').addEventListener('click', async () => {
  if (ocupado || atualizando || papel !== 'admin') return;
  const versao=geracao; bloquear(true);
  try { const dados=await api('atendimento'); if(versao===geracao) preencherAtendimento(dados); }
  catch(e) { if(versao===geracao) erro(e); }
  finally { if(versao===geracao) bloquear(false); }
});
// Reconsulta o catálogo protegido; a geração impede restaurar dados após sair.
$('[data-admin-produtos-atualizar]').addEventListener('click', async () => {
  if (ocupado || atualizando || papel !== 'admin') return;
  const versao = geracao;
  bloquear(true);
  texto('[data-admin-produtos-mensagem]', 'Consultando produtos.');
  try {
    const resultado = await api('produtos');
    if (versao !== geracao) return;
    produtos = resultado;
    renderizarProdutos();
  } catch (e) { if (versao === geracao) erro(e); }
  finally { if (versao === geracao) bloquear(false); }
});
$('[data-admin-equipe-formulario]').addEventListener('submit', e => {
  e.preventDefault(); const conta = $('#conta-equipe').value.trim();
  preparar({ acao:'permissao', conta, anterior:equipe.find(p => p.conta === conta)?.permissao ?? null, permissao:$('#permissao-equipe').value }, `Alterar acesso da conta ${conta} para ${$('#permissao-equipe').selectedOptions[0].textContent}?`);
});
for (const [seletor,delta] of [['[data-auditoria-anterior]',-1],['[data-auditoria-proxima]',1]]) $(seletor).addEventListener('click', async () => {
  if (ocupado || atualizando) return;
  atualizando = true;
  paginaAuditoria = Math.max(0,paginaAuditoria+delta);
  const versao = geracao;
  try { await carregarAuditoria(versao); } catch(e) { if (versao === geracao) erro(e); }
  finally { if (versao === geracao) atualizando = false; }
});
$('[data-admin-fechar-detalhes]').addEventListener('click', () => detalhes.close());
$('[data-confirmacao-voltar]').addEventListener('click', () => { confirmacao.close(); pendente = null; });
for (const dialogo of [detalhes,confirmacao]) dialogo.addEventListener('cancel', e => { if (ocupado) e.preventDefault(); });

// Ao retornar pelo histórico, foco ou outra aba, conferir novamente a autorização.
// Enquanto visível, a consulta de permissão detecta revogação sem carregar pedidos repetidamente.
/**
 * Revalida a permissão sem recarregar pedidos a cada foco.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function conferirAcesso() {
  // Foco e temporizador podem disparar juntos durante a mesma visita.
  if (document.hidden || verificandoAcesso) return;
  if (!inicializado) { await carregar(); return; }
  const versao = geracao;
  verificandoAcesso = true;
  try {
    const sessao = await api('sessao');
    if (versao !== geracao) return;
    if (papel && sessao.permissao !== papel) { limpar(); await carregar(); }
  } catch(e) { if (versao === geracao) erro(e); }
  finally { if (versao === geracao) verificandoAcesso = false; }
}
window.addEventListener('pagehide',limpar);
window.addEventListener('pageshow', () => { if (!inicializado) void carregar(); });
window.addEventListener('focus', () => { if (!ocupado && !atualizando) void conferirAcesso(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) limpar(); else void carregar(); });
setInterval(() => { if (!ocupado && !atualizando) void conferirAcesso(); },60000);
$('#pedidos-inicio').value = hoje(); $('#pedidos-fim').value = hoje();
void carregar();
