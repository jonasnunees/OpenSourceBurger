import { protegerPaginaPessoal } from './acesso-pessoal.js';
import { observarSessao, solicitarAuth, verificarSessao } from './sessao.js';
import { mountNavigation } from '../components/navegacao.js';
import { resumoPedido, linkPedido } from './mensagem-pedido.js';
import { situacoesPedido } from './regras-administracao.js';
mountNavigation(document.querySelector('[data-navigation]'));
protegerPaginaPessoal();
const lista=document.querySelector('[data-pedidos-lista]');
const mensagem=document.querySelector('[data-pedidos-mensagem]');
let geracao=0;
const tentar=document.createElement('button'); tentar.type='button'; tentar.textContent='Tentar consultar novamente'; tentar.hidden=true;
mensagem.after(tentar); tentar.addEventListener('click',()=>void verificarSessao());
// A cada revalidação, apaga os dados da resposta anterior e ignora respostas atrasadas.
observarSessao(async estado=>{
  const atual=++geracao;
  lista.replaceChildren(); mensagem.textContent=''; tentar.hidden=true;
  document.querySelector('[data-pedidos-historico]').hidden=true;
  document.querySelector('[data-pedidos-vazio]').hidden=true;
  if(estado.tipo!=='autenticado') return;
  mensagem.textContent='Consultando seus pedidos.';
  try {
    const {pedidos}=await solicitarAuth('pedidos');
    if(atual!==geracao) return;
    for(const pedido of pedidos) {
      const item=document.createElement('li'), detalhes=document.createElement('details'), titulo=document.createElement('summary');
      titulo.textContent=`Pedido #${pedido.numero} — ${new Date(pedido.criadoEm).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}`;
      const resumo=document.createElement('p'); resumo.className='pedido-resumo'; resumo.textContent=resumoPedido(pedido);
      const link=document.createElement('a'); link.textContent='Abrir mensagem no WhatsApp (nova aba)'; link.href=linkPedido(pedido); link.target='_blank'; link.rel='noopener noreferrer';
      detalhes.append(titulo,resumo,link);
      const historico=document.createElement('ul');
      for(const evento of pedido.historico ?? []) {
        const linha=document.createElement('li'); linha.textContent=`${situacoesPedido[evento.situacao]} · ${new Date(evento.criadoEm).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}${evento.motivo ? ' · '+evento.motivo : ''}`; historico.append(linha);
      }
      detalhes.append(historico); item.append(detalhes); lista.append(item);
    }
    document.querySelector('[data-pedidos-historico]').hidden=!pedidos.length;
    document.querySelector('[data-pedidos-vazio]').hidden=!!pedidos.length;
    mensagem.textContent=pedidos.length?'Até 50 pedidos mais recentes. Situações informadas pela equipe na última consulta. Para atualizar, toque em Tentar consultar novamente. Cancelamentos devem ser solicitados à loja.':'Nenhum pedido registrado por esta versão na sua conta.';
    tentar.textContent='Atualizar pedidos'; tentar.hidden=false;
  } catch(e) { if(atual!==geracao)return; mensagem.textContent=e.message; tentar.hidden=false; }
});
