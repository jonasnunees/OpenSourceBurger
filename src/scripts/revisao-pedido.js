/** @file Prepara a entrada e apresenta a revisão assinada sem registrar o pedido. */
import { solicitarAuth } from "./sessao.js";
import { resumoPedido } from "./mensagem-pedido.js";
import { bandeiras } from "./regras-finalizacao.js";

/** @param {Function} campo Localiza controles pelo nome.
 * @returns {Object} Forma de pagamento e dados aplicáveis, com troco em centavos.
 * @throws {Error} Se o valor informado para troco for inválido.
 */
function lerPagamento(campo) {
  const pagamento = { forma: campo("forma").value };
  if (["credito", "debito"].includes(pagamento.forma)) pagamento.bandeira = campo("bandeira").value;
  if (pagamento.forma === "dinheiro") {
    pagamento.precisaTroco = campo("troco").value === "sim";
    if (pagamento.precisaTroco) {
      const valor = campo("trocoPara").value.trim();
      if (!/^\d{1,6}([,.]\d{1,2})?$/.test(valor))
        throw new Error("Informe o valor para troco em reais, por exemplo 100,00.");
      pagamento.trocoPara = Math.round(Number(valor.replace(",", ".")) * 100);
    }
  }

  return pagamento;
}
/**
 * @param {Function} campo Localiza controles pelo nome.
 * @param {Object} pedido Itens, identificação e benefícios escolhidos nas páginas anteriores.
 * @param {Object} entrega Endereço confirmado ou dados do visitante.
 * @returns {Object} Dados submetidos à conferência comercial.
 */
function lerEntrada(campo, { identificacao, itens, cupom, lerResgate }, entrega) {
  const e = {
    identificacao,
    nome: campo("nome").value,
    telefone: campo("telefone").value,
    modalidade: campo("modalidade").value,
    itens,
    observacoes: campo("observacoes").value,
    pagamento: lerPagamento(campo),
    ...entrega,
  };
  if (identificacao === "conta" && cupom) e.cupom = cupom;
  const resgate = lerResgate();
  if (resgate) e.resgate = resgate;
  return e;
}

/**
 * @param {Object} controles Formulário e funções de acesso aos campos.
 * @returns {Object} Operações de edição, consulta e apresentação da revisão.
 */
export function montarRevisao({ $, campo, form }) {
  const avisoRevisao = $("[data-aviso-revisao]");
  const avisoRegistro = $("[data-aviso-registro]");
  for (const nome of bandeiras) campo("bandeira").add(new Option(nome, nome));

  /**
   * Descarta uma revisão quando os dados mudam.
   * @returns {void}
   */
  function invalidar() {
    $("[data-revisao]").hidden = true;
    $("[data-resumo]").textContent = "";
    avisoRevisao.textContent = "";
    avisoRegistro.textContent = "";
  }

  /** @returns {void} Mostra apenas os campos da forma escolhida. */
  function atualizarPagamento() {
    $("[data-bandeira]").hidden = !["credito", "debito"].includes(campo("forma").value);
    $("[data-dinheiro]").hidden = campo("forma").value !== "dinheiro";
    $("[data-troco]").hidden = campo("troco").value !== "sim";
  }

  /**
   * A assinatura e a entrada viajam juntas para que o registro revalide exatamente a revisão exibida.
   * @param {Object} pedido Seleção e identidade atuais.
   * @param {Object} entrega Dados da modalidade.
   * @returns {Promise<Object>} Entrada, assinatura e resumo calculado pelo servidor.
   */
  async function consultar(pedido, entrega) {
    const entrada = lerEntrada(campo, pedido, entrega);
    const resultado = await solicitarAuth("finalizar", {
      acao: "revisar",
      identificacao: entrada.identificacao,
      entrada,
    });

    return { entrada, revisao: resultado.revisao, dados: resultado.dados };
  }
  /** @param {Object} dados Valores conferidos pelo servidor.
   * @returns {void} Exibe a última etapa antes do registro.
   */
  function mostrar(dados) {
    $("[data-resumo]").textContent = resumoPedido({ dados: dados }, false);
    avisoRevisao.textContent = "";
    form.hidden = true;
    $("[data-revisao]").hidden = false;
    $("#titulo-revisao").focus();
  }
  return { invalidar, atualizarPagamento, consultar, mostrar, avisoRevisao, avisoRegistro };
}
