import { diasAtendimento, validarAtendimento } from './regras-atendimento.js';
const form=document.querySelector('[data-atendimento-form]');
let atual=null;
export function limparAtendimento() {
  atual=null; form.reset(); form.querySelector('[data-atendimento-dias]').replaceChildren();
  document.querySelector('[data-atendimento-status]').textContent='';
}
export function preencherAtendimento(dados) {
  validarAtendimento(dados); atual=dados;
  form.elements.aceitando.checked=dados.aceitando;
  const lista=form.querySelector('[data-atendimento-dias]'); lista.replaceChildren();
  for (const dia of dados.horarios) {
    const grupo=document.createElement('fieldset'), titulo=document.createElement('legend');
    titulo.textContent=diasAtendimento[dia.dia]; grupo.append(titulo);
    for (const [nome,texto,tipo,valor] of [['ativo','Atender neste dia','checkbox',dia.ativo],['abre','Abertura','time',dia.abre],['fecha','Fechamento','time',dia.fecha]]) {
      const label=document.createElement('label'), input=document.createElement('input');
      label.textContent=texto; input.type=tipo; input.name=`${nome}-${dia.dia}`;
      if(tipo==='checkbox') input.checked=valor; else { input.value=valor ?? ''; input.step='60'; }
      label.append(input); grupo.append(label);
    }
    const ajustar=()=>{for(const nome of ['abre','fecha']) {const input=form.elements[`${nome}-${dia.dia}`]; input.disabled=!form.elements[`ativo-${dia.dia}`].checked; input.required=!input.disabled;}};
    lista.append(grupo);
    // Os campos passam a integrar form.elements depois de anexados ao formulário.
    form.elements[`ativo-${dia.dia}`].addEventListener('change',ajustar); ajustar();
  }
  document.querySelector('[data-atendimento-status]').textContent=dados.aceitando
    ? 'Novos pedidos habilitados dentro dos horários abaixo.' : 'Novos pedidos pausados. A agenda semanal está preservada.';
}
export function iniciarAtendimento(preparar) {
  form.addEventListener('submit',e=>{
    e.preventDefault(); if(!atual) return;
    const operacao={acao:'salvar_atendimento',versao:atual.versao,aceitando:form.elements.aceitando.checked,
      horarios:atual.horarios.map(d=>{const ativo=form.elements[`ativo-${d.dia}`].checked;return {dia:d.dia,ativo,abre:ativo?form.elements[`abre-${d.dia}`].value:null,fecha:ativo?form.elements[`fecha-${d.dia}`].value:null};})};
    try {
      validarAtendimento(operacao);
      document.querySelector('[data-atendimento-status]').textContent='Revise a agenda e confirme a alteração.';
      preparar(operacao,`${operacao.aceitando?'Habilitar novos pedidos dentro da agenda':'Pausar novos pedidos'}. ${operacao.horarios.map(d=>`${diasAtendimento[d.dia]}: ${d.ativo?`${d.abre} às ${d.fecha}`:'fechado'}`).join('; ')}. Horário de Brasília. Pedidos registrados permanecem em andamento.`);
    } catch(e) { document.querySelector('[data-atendimento-status]').textContent=e.message; }
  });
}
