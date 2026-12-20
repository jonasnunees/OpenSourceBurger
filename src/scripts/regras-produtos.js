/** @file Cadastro e imagens públicas dos produtos. */
import {
  MAX_ID_PRODUTO,
  MAX_NOME_PRODUTO,
  MAX_DESCRICAO_PRODUTO,
  CATEGORIA_PROMOCOES,
} from "../config/limites-comerciais.js";
import { textoObrigatorioValido, versaoValida, precoValido } from "./validacoes-comerciais.js";

const MAX_CATEGORIA = 100;

const CAMINHO_PRODUTO =
  /^\/src\/assets\/images\/(products|promotions)\/[a-zA-Z0-9_-]+\.(webp|png|jpg|jpeg|svg)$/;
const CAMINHO_PREMIO = /^\/src\/assets\/images\/rewards\/reward-[0-9]+\.png$/;

/**
 * @param {unknown} valor Referência opcional informada na edição.
 * @returns {boolean} Aceita ausência de imagem ou arquivo local permitido.
 */
export function imagemProdutoValida(valor) {
  return typeof valor === "string" && (valor === "" || CAMINHO_PRODUTO.test(valor));
}

/**
 * @param {unknown} valor Caminho recebido do catálogo.
 * @returns {boolean} Inclui os prêmios antigos somente na exibição pública.
 */
export function imagemPublicaProdutoValida(valor) {
  return imagemProdutoValida(valor) || (typeof valor === "string" && CAMINHO_PREMIO.test(valor));
}

/**
 * @param {Object} produto Campos de criação ou edição.
 * @throws {Error} Cadastro inválido ou alteração indevida de preço.
 * @returns {Object} Cadastro conferido antes da gravação autorizada.
 */
export function validarCadastroProduto(produto) {
  if (
    !produto ||
    typeof produto.id !== "string" ||
    produto.id.length > MAX_ID_PRODUTO ||
    !textoObrigatorioValido(produto.nome, MAX_NOME_PRODUTO) ||
    typeof produto.descricao !== "string" ||
    produto.descricao.length > MAX_DESCRICAO_PRODUTO ||
    typeof produto.categoria !== "string" ||
    !produto.categoria ||
    produto.categoria.length > MAX_CATEGORIA ||
    produto.categoria === CATEGORIA_PROMOCOES ||
    !imagemProdutoValida(produto.imagem) ||
    typeof produto.arquivado !== "boolean"
  )
    throw new Error("Confira nome, descrição, categoria e referência da imagem.");
  if (produto.id === "") {
    if (produto.versao !== null || produto.arquivado || !precoValido(produto.preco))
      throw new Error("Informe um preço inicial válido.");
  } else if (!versaoValida(produto.versao) || produto.preco !== null)
    throw new Error(
      "Atualize o produto antes de editar. Preços existentes são alterados na gestão de preços.",
    );
  return produto;
}
