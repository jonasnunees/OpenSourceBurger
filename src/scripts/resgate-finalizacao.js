import { prepararPremios } from '../config/fidelidade.js';
import { carregarPremios } from './premios-remotos.js';
import { variantesPremio } from './regras-resgate.js';
import { solicitarAuth } from './sessao.js';

// A finalização recebe somente o prêmio escolhido na página de fidelidade.
export async function montarResgate(form, produtos, conta) {
  const id = new URLSearchParams(location.search).get('resgate');
  const secao = form.querySelector('[data-resgate]');
  const opcoes = secao.querySelector('[data-resgate-opcoes]');
  const aviso = secao.querySelector('[data-resgate-aviso]');

  function mostrarFalha(mensagem) {
    return () => {
      secao.hidden = false;
      opcoes.replaceChildren();
      aviso.textContent = mensagem;
      return () => { throw new Error(mensagem); };
    };
  }

  if (!id) return () => {
    secao.hidden = true;
    opcoes.replaceChildren();
    return () => null;
  };
  if (!conta) return mostrarFalha('Entre na sua conta e escolha o prêmio na página de fidelidade.');

  let definicao;
  let premio;
  try {
    const [definicoes, { resultado }] = await Promise.all([carregarPremios(), solicitarAuth('pontos')]);
    definicao = definicoes.find(item => item.id === id);
    if (!definicao) return mostrarFalha('Este prêmio está indisponível.');
    [premio] = prepararPremios(produtos, [definicao]);
    if (!premio?.available || !premio.productIds?.length || premio.demoPrice) {
      return mostrarFalha('Este prêmio está indisponível.');
    }
    if (BigInt(resultado.saldo) < BigInt(premio.requiredPoints)) {
      return mostrarFalha('Você ainda não tem pontos suficientes para este prêmio.');
    }
  } catch {
    return mostrarFalha('Não foi possível conferir o prêmio. Recarregue a página para tentar novamente.');
  }

  return () => {
    secao.hidden = false;
    opcoes.replaceChildren();
    aviso.textContent = `${premio.name} — ${premio.requiredPoints} pontos. Confira o custo na revisão.`;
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
    return () => {
      const selections = {};
      for (const select of opcoes.querySelectorAll('[data-grupo-premio]')) {
        selections[select.dataset.grupoPremio] = [...select.selectedOptions].map(option => option.value).filter(Boolean);
      }
      return { id, productId: variante.value, selections };
    };
  };
}
