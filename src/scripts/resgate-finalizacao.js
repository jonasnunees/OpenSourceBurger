import { prepararPremios } from '../config/fidelidade.js';
import { variantesPremio } from './regras-resgate.js';

// Seleção local apenas para revisão; o servidor recalcula e efetiva o débito.
export function montarResgate(form, produtos, rewardDefinitions) {
  const escolha=form.elements.namedItem('premio');
  const opcoes=document.querySelector('[data-resgate-opcoes]');
  const aviso=document.querySelector('[data-resgate-aviso]');
  const anterior=escolha.value || new URLSearchParams(location.search).get('resgate');
  escolha.replaceChildren(new Option('Sem resgate',''));
  const premios=prepararPremios(produtos,rewardDefinitions).filter(r=>r.available && r.productIds?.length && !r.demoPrice);
  for(const r of premios) escolha.add(new Option(`${r.name} — ${r.requiredPoints} pontos`,r.id));
  if(premios.some(r=>r.id===anterior)) escolha.value=anterior;
  function exibir() {
    opcoes.replaceChildren();
    const definicao=rewardDefinitions.find(r=>r.id===escolha.value);
    aviso.textContent=definicao?'Confirme a variante e os pontos na revisão antes de registrar.':'';
    if(!definicao) return;
    form.elements.namedItem('identificacao').value='conta';
    const label=document.createElement('label'); label.textContent='Variante do prêmio';
    const variante=document.createElement('select'); variante.name='variantePremio';
    const variantes=variantesPremio(definicao,produtos);
    for(const p of variantes) variante.add(new Option(p.name,p.id));
    label.append(variante); opcoes.append(label);
    const grupos=document.createElement('div'); opcoes.append(grupos);
    function mostrarGrupos() {
      grupos.replaceChildren();
      const produto=variantes.find(p=>p.id===variante.value);
      for(const g of produto.optionGroups) {
        const permitidas=g.options.filter(o=>o.available && (g.replacesBasePrice ? o.id===definicao.optionId : o.price===0));
        if(!permitidas.length && g.minSelections===0) continue;
        const l=document.createElement('label'); l.textContent=`${g.name} (de ${g.minSelections} a ${g.maxSelections})`;
        const select=document.createElement('select'); select.dataset.grupoPremio=g.id;
        select.multiple=g.maxSelections>1;
        if(!select.multiple && !g.minSelections) select.add(new Option('Sem opção',''));
        for(const o of permitidas) select.add(new Option(o.name,o.id));
        l.append(select); grupos.append(l);
      }
    }
    variante.addEventListener('change',mostrarGrupos); mostrarGrupos();
  }
  escolha.onchange=exibir; exibir();
  return () => {
    if(!escolha.value) return null;
    const selections={};
    for(const select of opcoes.querySelectorAll('[data-grupo-premio]')) selections[select.dataset.grupoPremio]=[...select.selectedOptions].map(o=>o.value).filter(Boolean);
    return {id:escolha.value,productId:form.elements.namedItem('variantePremio').value,selections};
  };
}
