/** @file Ofertas e modalidades permitidas. */
import { imagemProdutoValida } from "./regras-produtos.js";
import {
  MODALIDADES,
  MAX_ID_PRODUTO,
  MAX_NOME_PRODUTO,
  MAX_DESCRICAO_PRODUTO,
} from "../config/limites-comerciais.js";
import { textoObrigatorioValido, versaoValida, precoValido } from "./validacoes-comerciais.js";

// A pizza permanece excluída da gestão de ofertas.
const PROMOCAO_EXCLUIDA = "promo_5";
/**
 * Exige ao menos uma modalidade sem repetições.
 * @param {unknown} lista Modalidades enviadas.
 * @returns {boolean} Indica se todas são permitidas.
 */
function modalidadesValidas(lista) {
  return (
    Array.isArray(lista) &&
    lista.length > 0 &&
    lista.length <= MODALIDADES.length &&
    new Set(lista).size === lista.length &&
    !lista.some((modalidade) => !MODALIDADES.includes(modalidade))
  );
}
/**
 * Verifica a edição de uma oferta existente.
 * @param {Object} oferta Dados comerciais.
 * @returns {Object} Oferta original.
 * @throws {Error} Oferta inválida ou excluída.
 */
export function validarPromocao(oferta) {
  if (
    !oferta ||
    typeof oferta.id !== "string" ||
    !oferta.id ||
    oferta.id === PROMOCAO_EXCLUIDA ||
    oferta.id.length > MAX_ID_PRODUTO ||
    !versaoValida(oferta.versao) ||
    !textoObrigatorioValido(oferta.titulo, MAX_NOME_PRODUTO) ||
    typeof oferta.descricao !== "string" ||
    oferta.descricao.length > MAX_DESCRICAO_PRODUTO ||
    !imagemProdutoValida(oferta.imagem) ||
    !precoValido(oferta.preco) ||
    typeof oferta.disponivel !== "boolean" ||
    !modalidadesValidas(oferta.modalidades)
  )
    throw new Error("Confira os dados da promoção e selecione entrega ou retirada.");
  return oferta;
}
/**
 * Traduz a restrição de atendimento da oferta.
 * @param {string[]} modalidades Modalidades da promoção.
 * @returns {string} Rótulo comercial.
 */
export const condicaoPromocao = (modalidades) => {
  if (modalidades?.length === MODALIDADES.length) return "Entrega e retirada";
  return modalidades?.[0] === "entrega" ? "Somente entrega" : "Somente retirada";
};
