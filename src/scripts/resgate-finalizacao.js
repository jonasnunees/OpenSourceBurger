/** @file Confere o prêmio escolhido na fidelidade e monta suas variantes na finalização. */
import { prepararPremios } from "../config/fidelidade.js";
import { carregarPremios, consultarSaldo } from "./premios-remotos.js";
import { variantesPremio } from "./regras-resgate.js";
import { formatarPontos } from "./formatacao.js";
import { premioDisponivel } from "./regras-de-fidelidade.js";

/**
 * Adia a montagem até a finalização confirmar que a consulta ainda é atual.
 * @param {HTMLFormElement} form Formulário do pedido.
 * @param {Object[]} produtos Catálogo vigente.
 * @param {boolean|Object} conta Sessão autenticada.
 * @returns {Promise<Function>} Montagem que devolve o leitor do resgate.
 */
export async function montarResgate(form, produtos, conta) {
  const id = new URLSearchParams(location.search).get("resgate");
  const secao = form.querySelector("[data-resgate]");
  const opcoes = secao.querySelector("[data-resgate-opcoes]");
  const aviso = secao.querySelector("[data-resgate-aviso]");

  /**
   * @param {string} mensagem Motivo do bloqueio.
   * @returns {Function} Montagem que impede revisar silenciosamente sem o prêmio.
   */
  function mostrarFalha(mensagem) {
    return () => {
      secao.hidden = false;
      opcoes.replaceChildren();
      aviso.textContent = mensagem;
      return () => {
        throw new Error(mensagem);
      };
    };
  }

  if (!id)
    return () => {
      secao.hidden = true;
      opcoes.replaceChildren();
      return () => null;
    };
  if (!conta)
    return mostrarFalha(
      "Entre na sua conta e escolha o prêmio na página de fidelidade.",
    );

  let variantes;
  let premio;
  try {
    const [definicoes, saldo] = await Promise.all([
      carregarPremios(),
      consultarSaldo(),
    ]);
    const definicao = definicoes.find((item) => item.id === id);
    if (!definicao) return mostrarFalha("Este prêmio está indisponível.");
    [premio] = prepararPremios(produtos, [definicao]);
    variantes = variantesPremio(definicao, produtos);
    if (!premioDisponivel(premio) || !variantes.length) {
      return mostrarFalha("Este prêmio está indisponível.");
    }
    if (saldo < BigInt(premio.requiredPoints)) {
      return mostrarFalha(
        "Você ainda não tem pontos suficientes para este prêmio.",
      );
    }
  } catch {
    return mostrarFalha(
      "Não foi possível conferir o prêmio. Recarregue a página para tentar novamente.",
    );
  }

  return () => {
    secao.hidden = false;
    opcoes.replaceChildren();
    aviso.textContent = `${premio.name} — ${formatarPontos(premio.requiredPoints)} pontos. Confira o custo na revisão.`;
    const label = document.createElement("label");
    label.textContent = "Variante do prêmio";
    const variante = document.createElement("select");
    variante.name = "variantePremio";

    for (const p of variantes) variante.add(new Option(p.name, p.id));
    label.append(variante);
    opcoes.append(label);
    const grupos = document.createElement("div");
    opcoes.append(grupos);
    /** @returns {void} Exibe a opção vinculada e apenas adicionais gratuitos. */
    function mostrarGrupos() {
      grupos.replaceChildren();
      const produto = variantes.find((p) => p.id === variante.value);
      for (const g of produto.optionGroups) {
        const permitidas = g.options.filter(
          (o) =>
            o.available &&
            (g.replacesBasePrice ? o.id === premio.optionId : o.price === 0),
        );
        if (!permitidas.length && g.minSelections === 0) continue;
        const l = document.createElement("label");
        l.textContent = `${g.name} (de ${g.minSelections} a ${g.maxSelections})`;
        const select = document.createElement("select");
        select.dataset.grupoPremio = g.id;
        select.multiple = g.maxSelections > 1;
        if (!select.multiple && !g.minSelections)
          select.add(new Option("Sem opção", ""));
        for (const o of permitidas) select.add(new Option(o.name, o.id));
        l.append(select);
        grupos.append(l);
      }
    }
    variante.addEventListener("change", mostrarGrupos);
    mostrarGrupos();
    // O servidor recalcula custo e elegibilidade antes do débito. O cliente só envia escolhas.
    return () => {
      const selections = {};
      for (const select of opcoes.querySelectorAll("[data-grupo-premio]")) {
        selections[select.dataset.grupoPremio] = [...select.selectedOptions]
          .map((option) => option.value)
          .filter(Boolean);
      }
      return { id, productId: variante.value, selections };
    };
  };
}
