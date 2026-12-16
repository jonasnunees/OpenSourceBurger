import { solicitarAuth } from './sessao.js';
import { validarCampanha, normalizarCodigo } from './regras-cupons.js';
import { dinheiro } from './mensagem-pedido.js';
const $=s=>document.querySelector(s), form=$('[data-campanha-form]');
let geracao=0, consulta=0, pendente, ocupado=false;
let revisarSuspensao;
export function iniciarSuspensaoCupons(preparar){revisarSuspensao=preparar;}
const aviso=t=>{$('[data-campanha-aviso]').textContent=t;};
const data=v=>new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
function resumo(c) {
  return `${c.codigo}: ${c.tipo==='fixo'?dinheiro(c.valor):`${c.valor/100}%`}\nMínimo: ${dinheiro(c.minimo)}; teto: ${dinheiro(c.teto)}\nLimite global: ${c.limite ?? 'sem limite'}\nDistribuição: ${data(c.inicio)} até ${data(c.distribuicaoFim)}\nUso até: ${data(c.usoFim)}\nPúblico: ${c.publico.length?c.publico.join(', '):'todas as contas confirmadas'}`;
}
// Campanhas podem conter o público por e-mail. Limpar também o diálogo evita
// deixar esses dados no histórico da página ou após revogação do acesso.
export function limparCampanhas() {
  geracao++; consulta++; pendente=null; ocupado=false;form.reset();
  $('[data-campanha-confirmar]').disabled=false;
  $('[data-campanhas-lista]').replaceChildren();aviso('');$('[data-campanha-dialog]').close();
  $('[data-campanha-resumo]').textContent='';$('[data-campanha-retorno]').textContent='';
}
export async function carregarCampanhas() {
  const atual=geracao, numero=++consulta;aviso('Carregando campanhas.');
  try {
    const {resultado}=await solicitarAuth('cupons',{acao:'campanhas'});
    if(atual!==geracao || numero!==consulta)return;
    $('[data-campanhas-lista]').replaceChildren();
    for(const c of resultado) {
      const li=document.createElement('li'),texto=document.createElement('p'),uso=document.createElement('p'),botao=document.createElement('button');
      texto.textContent=resumo(c);uso.textContent=`${c.suspensa?'Suspensa':'Ativa'} — ${c.recebimentos} recebimento(s), ${c.usos} uso(s)${c.limite!==null?`, ${Math.max(0,c.limite-c.usos)} uso(s) restante(s)` : ''}.`;
      botao.type='button';botao.textContent=c.suspensa?'Retomar campanha':'Suspender campanha';botao.setAttribute('aria-label',`${botao.textContent}: ${c.codigo}`);
      botao.addEventListener('click',()=>revisarSuspensao?.({acao:'suspender_cupom',codigo:c.codigo,versao:c.versao,suspensa:!c.suspensa},`${c.suspensa?'Retomar':'Suspender'} ${c.codigo}? ${c.suspensa?'Validade, elegibilidade e limites originais continuam valendo.':'Novos recebimentos e aplicações serão bloqueados, inclusive cupons já recebidos.'} Pedidos registrados e descontos anteriores permanecem preservados.`));
      li.append(texto,uso,botao);$('[data-campanhas-lista]').append(li);
    }
    aviso(resultado.length?'Campanhas atualizadas.':'Nenhuma campanha cadastrada.');
  } catch(e) {if(atual===geracao && numero===consulta)aviso(e.message+' Use Atualizar campanhas para tentar novamente.');}
}
form.addEventListener('submit',e=>{
  e.preventDefault();if(ocupado)return;
  try {
    const f=Object.fromEntries(new FormData(form));
    const centavos=v=>{if(!/^\d{1,8}([,.]\d{1,2})?$/.test(v))throw new Error('Informe valores com até duas casas decimais.');return Math.round(Number(v.replace(',','.'))*100);};
    // Converter Brasília explicitamente evita usar o fuso do dispositivo da equipe.
    pendente={acao:'criar',codigo:normalizarCodigo(f.codigo),tipo:f.tipo,valor:centavos(f.valor),minimo:centavos(f.minimo),teto:centavos(f.teto),limite:f.limite?Number(f.limite):null,
      inicio:new Date(f.inicio+'-03:00').toISOString(),distribuicaoFim:new Date(f.distribuicaoFim+'-03:00').toISOString(),usoFim:new Date(f.usoFim+'-03:00').toISOString(),
      publico:f.publico.trim()?f.publico.split(',').map(v=>v.trim().toLowerCase()):[]};
    validarCampanha(pendente);$('[data-campanha-retorno]').textContent='';$('[data-campanha-resumo]').textContent=resumo(pendente);$('[data-campanha-dialog]').showModal();
  } catch(e) {aviso(e.message);}
});
$('[data-campanha-voltar]').addEventListener('click',()=>{if(!ocupado)$('[data-campanha-dialog]').close();});
$('[data-campanha-confirmar]').addEventListener('click',async()=>{
  if(ocupado||!pendente)return;ocupado=true;const atual=geracao;
  $('[data-campanha-confirmar]').disabled=true;
  try {
    await solicitarAuth('cupons',pendente);
    if(atual!==geracao)return;
    $('[data-campanha-dialog]').close();form.reset();pendente=null;
    await carregarCampanhas();if(atual!==geracao)return;aviso('Campanha criada. O código pode ser divulgado ao público definido.');
  } catch(e) {if(atual===geracao){const mensagem=e.message+' Repita a confirmação para conferir a mesma configuração sem duplicar.';aviso(mensagem);$('[data-campanha-retorno]').textContent=mensagem;}}
  finally {if(atual===geracao){ocupado=false;$('[data-campanha-confirmar]').disabled=false;}}
});
$('[data-campanhas-atualizar]').addEventListener('click',()=>void carregarCampanhas());
