/** @file Revisão de itens, entrega e pagamento. */
import { encontrarArea, validarArea } from "./regras-entrega.js";
import { prepareItem } from "./regras-cardapio.js";
import { validarEndereco } from "./regras-enderecos.js";
import {
  MAX_LINHAS_PEDIDO,
  MAX_OBSERVACAO_ITEM,
  MAX_UNIDADES_PRODUTO,
  TELEFONE_COM_DDD,
  MODALIDADES,
  CATEGORIA_PROMOCOES,
} from "../config/limites-comerciais.js";
import { quantidadeValida, observacaoValida } from "./validacoes-comerciais.js";

const MIN_NOME_PEDIDO = 3;
const MAX_NOME_PEDIDO = 150;
const MAX_OBSERVACAO_PEDIDO = 300;
const MAX_TROCO_CENTAVOS = 10_000_000;
const CARTOES = ["credito", "debito"];

export const bandeiras = ["Visa", "Mastercard", "Elo", "American Express", "Hipercard"];
export const situacaoRegistrado = "Registrado — confirme o atendimento pelo WhatsApp";

/**
 * Rejeita a revisão mantendo a mensagem da regra.
 * @param {string} mensagem Orientação para corrigir o pedido.
 * @returns {never} Interrompe a revisão.
 * @throws {Error} Falha de validação.
 */
function erro(mensagem) {
  throw Object.assign(new Error(mensagem), { status: 400 });
}
/**
 * Adia somente o mínimo do troco quando o desconto ainda será calculado.
 * @param {Object} pagamento Forma e dados fornecidos.
 * @param {number} total Valor em centavos.
 * @param {boolean} adiarTroco Indica revisão anterior ao desconto.
 * @returns {Object} Campos aplicáveis à forma escolhida.
 * @throws {Error} Dados incompletos ou troco inválido.
 */
function validarPagamento(pagamento, total, adiarTroco) {
  if (!pagamento || !["dinheiro", "pix", ...CARTOES].includes(pagamento.forma))
    erro("Escolha a forma de pagamento.");
  const pagamentoValidado = { forma: pagamento.forma };
  if (CARTOES.includes(pagamento.forma)) {
    if (!bandeiras.includes(pagamento.bandeira)) erro("Escolha a bandeira do cartão.");
    pagamentoValidado.bandeira = pagamento.bandeira;
  }
  if (pagamento.forma === "dinheiro") {
    if (typeof pagamento.precisaTroco !== "boolean") erro("Informe se precisa de troco.");
    pagamentoValidado.precisaTroco = pagamento.precisaTroco;
    if (pagamento.precisaTroco) {
      if (
        !Number.isSafeInteger(pagamento.trocoPara) ||
        pagamento.trocoPara < (adiarTroco ? 0 : total) ||
        pagamento.trocoPara > MAX_TROCO_CENTAVOS
      )
        erro("O valor para troco deve ser suficiente para o total.");
      pagamentoValidado.trocoPara = pagamento.trocoPara;
    }
  }

  return pagamentoValidado;
}
/**
 * Calcula o pedido sem cobrar taxa na retirada.
 * @param {Object} entrada Pedido enviado.
 * @param {Object[]} produtos Catálogo atual.
 * @param {Object} [opcoes] Configuração da revisão.
 * @param {boolean} [opcoes.adiarTroco] Permite conferir o mínimo depois.
 * @param {Object[]} [opcoes.areas] Cobertura vigente.
 * @returns {Object} Pedido e totais em centavos.
 * @throws {Error} Pedido inválido.
 */
export function calcularRevisao(entrada, produtos, { adiarTroco = false, areas = [] } = {}) {
  if (!entrada || !["conta", "visitante"].includes(entrada.identificacao))
    erro("Escolha como deseja se identificar.");
  const nome = typeof entrada.nome === "string" ? entrada.nome.trim() : "";
  const telefone = typeof entrada.telefone === "string" ? entrada.telefone.replace(/\D/g, "") : "";
  if (
    nome.length < MIN_NOME_PEDIDO ||
    nome.length > MAX_NOME_PEDIDO ||
    !TELEFONE_COM_DDD.test(telefone)
  )
    erro("Informe nome e WhatsApp com DDD.");
  if (!MODALIDADES.includes(entrada.modalidade)) erro("Escolha entrega ou retirada.");
  let endereco = null,
    taxa = 0;
  if (entrada.modalidade === "entrega") {
    const validacao = validarEndereco({ ...entrada.endereco, padrao: false });
    if (Object.keys(validacao.erros).length) erro("Confira os campos obrigatórios do endereço.");
    endereco = validacao.dados;
    const bairro = encontrarArea(areas, endereco);
    if (!bairro)
      erro("Endereço fora da área atendida. Confira cidade e bairro ou escolha retirada.");
    validarArea(bairro);
    taxa = bairro.taxa;
  }
  const { itens, subtotal } = calcularProdutos(entrada.itens, produtos, entrada);
  const total = subtotal + taxa;
  const pagamento = entrada.pagamento;
  const pagamentoValidado = validarPagamento(pagamento, total, adiarTroco);
  if (typeof entrada.observacoes !== "string" || entrada.observacoes.length > MAX_OBSERVACAO_PEDIDO)
    erro(`Observações do pedido devem ter até ${MAX_OBSERVACAO_PEDIDO} caracteres.`);
  return {
    nome,
    telefone,
    modalidade: entrada.modalidade,
    endereco,
    itens,
    pagamento: pagamentoValidado,
    observacoes: entrada.observacoes.trim(),
    subtotal,
    taxa,
    total,
  };
}

// No carrinho, a modalidade ainda não foi escolhida.
/**
 * Soma variantes por produto e recalcula os preços pelo catálogo.
 * @param {Object[]} selecao Linhas do carrinho.
 * @param {Object[]} produtos Catálogo atual.
 * @param {Object} [opcoes] Contexto da compra.
 * @param {string} [opcoes.modalidade] Entrega ou retirada.
 * @param {Object} [opcoes.resgate] Permite seleção vazia com prêmio.
 * @returns {Object} Itens validados e subtotal em centavos.
 * @throws {Error} Seleção inválida.
 */
export function calcularProdutos(selecao, produtos, { modalidade, resgate } = {}) {
  if (
    !Array.isArray(selecao) ||
    (!selecao.length && !resgate) ||
    selecao.length > MAX_LINHAS_PEDIDO
  )
    erro("Revise os produtos do carrinho.");
  const quantidades = new Map();
  const itens = selecao.map((item) => {
    if (!item || !quantidadeValida(item.quantity)) erro("Quantidade inválida.");
    const produto = produtos.find((p) => p.id === item.productId);
    if (
      modalidade &&
      produto?.categoryId === CATEGORIA_PROMOCOES &&
      !produto.modalidades?.includes(modalidade)
    )
      erro(
        "Esta promoção não está disponível para a modalidade escolhida. Escolha outra modalidade ou revise o carrinho.",
      );
    let preparado;
    try {
      preparado = prepareItem(produto, item.selections);
    } catch (e) {
      erro(`${produto?.name ?? "Produto"}: ${e.message} Revise o carrinho.`);
    }
    const quantidade = (quantidades.get(item.productId) ?? 0) + item.quantity;
    if (quantidade > MAX_UNIDADES_PRODUTO)
      erro(`O limite é de ${MAX_UNIDADES_PRODUTO} unidades por produto, somando variantes.`);
    quantidades.set(item.productId, quantidade);
    if (!observacaoValida(item.notes))
      erro(`Observações do item devem ter até ${MAX_OBSERVACAO_ITEM} caracteres.`);
    return {
      ...preparado,
      nome: produto.name,
      quantity: item.quantity,
      notes: item.notes.trim(),
      ...(produto.categoryId === CATEGORIA_PROMOCOES
        ? { promocao: { descricao: produto.description, modalidades: produto.modalidades } }
        : {}),
    };
  });
  const subtotal = itens.reduce((soma, item) => soma + item.price * item.quantity, 0);
  return { itens, subtotal };
}
