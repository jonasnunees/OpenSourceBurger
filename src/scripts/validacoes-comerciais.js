/** @file Validações puras compartilhadas pelo catálogo e pelo pedido. */
import {
  CENTAVOS_POR_REAL,
  MAX_CENTAVOS,
  MAX_UNIDADES_PRODUTO,
  MAX_OBSERVACAO_ITEM,
} from "../config/limites-comerciais.js";

/**
 * Separa a parte decimal antes da conversão para evitar arredondamento.
 * @param {unknown} valor Preço ou taxa em reais.
 * @returns {number|null} Centavos ou null para formato inválido.
 */
export function lerCentavos(valor) {
  if (typeof valor !== "string" || !/^\d{1,8}([,.]\d{1,2})?$/.test(valor.trim())) return null;
  const [reais, fracao = ""] = valor.trim().replace(",", ".").split(".");
  return Number(reais) * CENTAVOS_POR_REAL + Number(fracao.padEnd(2, "0"));
}
/**
 * Confere versão comercial.
 * @param {unknown} valor Versão comercial.
 * @returns {boolean} Indica se o valor é aceito.
 */
export function versaoValida(valor) {
  return Number.isSafeInteger(valor) && valor >= 0;
}

/**
 * Confere preço positivo em centavos.
 * @param {unknown} valor Preço positivo em centavos.
 * @returns {boolean} Indica se o valor é aceito.
 */
export function precoValido(valor) {
  return Number.isSafeInteger(valor) && valor > 0 && valor <= MAX_CENTAVOS;
}

/**
 * Confere quantidade de uma linha do carrinho.
 * @param {unknown} valor Quantidade de uma linha do carrinho.
 * @returns {boolean} Indica se o valor é aceito.
 */
export function quantidadeValida(valor) {
  return Number.isSafeInteger(valor) && valor >= 1 && valor <= MAX_UNIDADES_PRODUTO;
}

/**
 * Confere observação do item antes de remover espaços.
 * @param {unknown} valor Observação do item antes de remover espaços.
 * @returns {boolean} Indica se o valor é aceito.
 */
export function observacaoValida(valor) {
  return typeof valor === "string" && valor.length <= MAX_OBSERVACAO_ITEM;
}

/**
 * Exige conteúdo além dos espaços e mede o texto original.
 * @param {unknown} valor Campo recebido.
 * @param {number} limite Comprimento máximo aceito.
 * @returns {boolean} Indica se o texto é preenchido e cabe no campo.
 */
export function textoObrigatorioValido(valor, limite) {
  return typeof valor === "string" && valor.trim().length > 0 && valor.length <= limite;
}
