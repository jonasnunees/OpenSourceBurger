/** @file Validação administrativa dos vínculos de prêmios. */
import { MAX_ID_PRODUTO, MAX_ID_OPCAO } from "../config/limites-comerciais.js";
import { textoObrigatorioValido, versaoValida } from "./validacoes-comerciais.js";

const MAX_ID_PREMIO = 200;
const MAX_NOME_PREMIO = 150;
const MAX_UNIDADES_PREMIO = 99;
const MAX_PRODUTOS_PREMIO = 50;

/**
 * Um prêmio inativo pode aguardar vínculo com o catálogo.
 * @param {string[]} produtos Identificadores sem repetição.
 * @param {boolean} ativo Situação solicitada.
 * @returns {boolean} Indica se os vínculos são aceitos.
 */
function vinculosValidos(produtos, ativo) {
  if (!Array.isArray(produtos) || produtos.length > MAX_PRODUTOS_PREMIO) return false;
  if (ativo && !produtos.length) return false;
  if (new Set(produtos).size !== produtos.length) return false;
  return !produtos.some((id) => typeof id !== "string" || !id || id.length > MAX_ID_PRODUTO);
}
/**
 * Confere a definição sem permitir que ela determine o custo em pontos.
 * @param {Object} premio Definição administrativa.
 * @returns {Object} Definição original.
 * @throws {Error} Dados ou vínculos inválidos.
 */
export function validarPremio(premio) {
  if (
    !premio ||
    typeof premio.id !== "string" ||
    !premio.id ||
    premio.id.length > MAX_ID_PREMIO ||
    !versaoValida(premio.versao) ||
    typeof premio.ativo !== "boolean" ||
    !textoObrigatorioValido(premio.nome, MAX_NOME_PREMIO) ||
    !Number.isSafeInteger(premio.quantidade) ||
    premio.quantidade < 1 ||
    premio.quantidade > MAX_UNIDADES_PREMIO ||
    !vinculosValidos(premio.produtos, premio.ativo) ||
    typeof premio.opcao !== "string" ||
    premio.opcao.length > MAX_ID_OPCAO
  )
    throw new Error("Confira nome, quantidade, produtos e variante do prêmio.");
  return premio;
}
