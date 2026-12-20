/** @file Cobertura e taxas em centavos. */
import { MAX_LOCALIDADE, UFS, MAX_CENTAVOS } from "../config/limites-comerciais.js";
import { textoObrigatorioValido, lerCentavos } from "./validacoes-comerciais.js";

// A mesma normalização é aplicada no banco para comparar cidade, UF e bairro.
/**
 * Uniformiza acentos, caixa e espaços da localidade.
 * @param {string} valor Bairro ou cidade.
 * @returns {string} Chave de comparação.
 */
export const normalizarEntrega = (valor) =>
  valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
export const ufsEntrega = [...UFS];
/**
 * Confere cobertura, disponibilidade e taxa.
 * @param {Object} dados Área informada.
 * @returns {Object} Área original.
 * @throws {Error} Dados inválidos.
 */
export function validarArea(dados) {
  if (
    !dados ||
    !["bairro", "cidade"].every((campo) => textoObrigatorioValido(dados[campo], MAX_LOCALIDADE)) ||
    !ufsEntrega.includes(dados.uf) ||
    typeof dados.disponivel !== "boolean" ||
    !Number.isSafeInteger(dados.taxa) ||
    dados.taxa < 0 ||
    dados.taxa > MAX_CENTAVOS
  )
    throw new Error("Confira bairro, cidade, UF e taxa de entrega.");
  return dados;
}
/**
 * Converte a taxa sem arredondamento.
 * @param {string} valor Taxa em reais.
 * @returns {number} Taxa em centavos.
 * @throws {Error} Formato ou valor fora do limite.
 */
export function taxaEmCentavos(valor) {
  const taxa = lerCentavos(valor);
  if (taxa === null) throw new Error("Informe a taxa em reais com até duas casas decimais.");
  // Taxa zero representa entrega gratuita.
  if (taxa > MAX_CENTAVOS) throw new Error("A taxa excede o limite permitido.");
  return taxa;
}
/**
 * Procura uma área ativa da mesma cidade e UF.
 * @param {Object[]} areas Áreas cadastradas.
 * @param {Object} endereco Endereço normalizado.
 * @returns {Object|undefined} Primeira área compatível.
 */
export function encontrarArea(areas, endereco) {
  return areas.find(
    (area) =>
      area.disponivel &&
      normalizarEntrega(area.bairro) === normalizarEntrega(endereco.neighborhood) &&
      normalizarEntrega(area.cidade) === normalizarEntrega(endereco.city) &&
      area.uf === endereco.state,
  );
}
