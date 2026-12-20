/** @file Atualiza o andamento do comprovante enquanto a página está visível. */
import { proximasSituacoes, situacoesPedido } from "./regras-administracao.js";
import { resumoPedido } from "./mensagem-pedido.js";
import { consultarTentativa } from "./tentativa-pedido.js";
/**
 * @param {Function} $ Busca os elementos do comprovante.
 * @param {Function} autenticado Informa se a conta continua disponível.
 * @returns {Object} Controles de início e encerramento da consulta automática.
 */
export function montarAcompanhamento($, autenticado) {
  let tentativa;
  const resultado = $("[data-resultado]");
  const etapasPedido = $("[data-etapas-pedido]");
  const situacaoPedido = $("[data-situacao-pedido]");
  const falhaAndamento = $("[data-falha-andamento]");
  const intervaloAndamento = 15000;
  let pedidoExibido, timerAndamento, consultaAndamento;

  /**
   * Representa as etapas da modalidade escolhida.
   * @param {Object} pedido Pedido consultado.
   * @returns {void}
   */
  function mostrarAndamento(pedido) {
    pedidoExibido = pedido;
    falhaAndamento.textContent = "";
    const texto = `Situação atual: ${situacoesPedido[pedido.situacao] ?? "Indisponível"}.`;
    if (situacaoPedido.textContent === texto) return;
    const etapas = [];
    for (let etapa = "registrado"; etapa; [etapa] = proximasSituacoes(etapa, pedido.dados.modalidade)) {
      etapas.push(etapa);
    }
    const cancelado = pedido.situacao === "cancelado";
    if (cancelado) {
      const anterior = pedido.historico?.findLast((evento) => evento.situacao === "cancelado")?.anterior;
      etapas.splice(Math.max(1, etapas.indexOf(anterior) + 1), etapas.length, "cancelado");
    }
    const atual = etapas.indexOf(pedido.situacao);
    etapasPedido.replaceChildren(
      ...etapas.map((etapa, indice) => {
        const item = document.createElement("li");
        item.textContent = situacoesPedido[etapa];
        if (indice <= atual) item.dataset.alcancada = "";
        if (indice === atual) item.setAttribute("aria-current", "step");
        return item;
      }),
    );
    situacaoPedido.textContent = texto;
    $("[data-orientacao-envio]").hidden = pedido.situacao !== "registrado";
  }
  /**
   * Agenda a próxima consulta enquanto o acompanhamento estiver ativo.
   * @param {number} [atraso] Espera em milissegundos.
   * @returns {void}
   */
  function agendarAndamento(atraso = intervaloAndamento) {
    clearTimeout(timerAndamento);
    if (
      document.hidden ||
      resultado.hidden ||
      !pedidoExibido ||
      consultaAndamento ||
      ["concluido", "cancelado"].includes(pedidoExibido.situacao)
    )
      return;
    timerAndamento = setTimeout(atualizarAndamento, atraso);
  }
  /**
   * Consulta a situação preservando o último resultado em falhas temporárias.
   * @returns {Promise<void>} Conclui a atualização.
   */
  async function atualizarAndamento() {
    if (document.hidden || resultado.hidden) return;
    if (tentativa.identificacao === "conta" && !autenticado()) {
      agendarAndamento();
      return;
    }
    const consulta = {};
    consultaAndamento = consulta;
    let proximaConsulta = intervaloAndamento;
    try {
      const { pedido } = await consultarTentativa(tentativa);
      if (consultaAndamento !== consulta) return;
      if (!pedido || pedido.numero !== pedidoExibido.numero) throw new Error();
      if (pedido.situacao !== pedidoExibido.situacao) {
        $("[data-comprovante]").textContent =
          resumoPedido(pedido) +
          $("[data-comprovante]").textContent.slice(resumoPedido(pedidoExibido).length);
      }
      mostrarAndamento(pedido);
    } catch (erro) {
      if (consultaAndamento !== consulta) return;
      if (erro.status === 429) proximaConsulta = 60000;
      const mensagem = "Não foi possível atualizar agora. Tentaremos novamente em instantes.";
      if (falhaAndamento.textContent !== mensagem) falhaAndamento.textContent = mensagem;
    } finally {
      if (consultaAndamento === consulta) {
        consultaAndamento = null;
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
    consultaAndamento = null;
    pedidoExibido = null;
    tentativa = null;
    etapasPedido.replaceChildren();
    situacaoPedido.textContent = "";
    falhaAndamento.textContent = "";
  }
  document.addEventListener("visibilitychange", () => agendarAndamento(0));

  /**
   * @param {Object} pedido Registro comprovado pela API.
   * @param {Object} acesso Tentativa autorizada para a consulta.
   * @returns {void} Substitui qualquer consulta pendente da visita anterior.
   */
  function iniciar(pedido, acesso) {
    limparAndamento();
    tentativa = acesso;
    mostrarAndamento(pedido);
    resultado.hidden = false;
    agendarAndamento();
  }
  return { iniciar, encerrar: limparAndamento };
}
