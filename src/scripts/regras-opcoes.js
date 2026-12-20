/** @file Grupos de variantes e adicionais. */
import { textoObrigatorioValido } from "./validacoes-comerciais.js";
import { MAX_ID_OPCAO, MAX_CENTAVOS } from "../config/limites-comerciais.js";

const CAMPOS_GRUPO = [
  "id",
  "name",
  "minSelections",
  "maxSelections",
  "replacesBasePrice",
  "options",
];
const CAMPOS_OPCAO = ["id", "name", "price", "available", "exclusive"];
const MAX_NOME_OPCAO = 100;
const MAX_OPCOES_GRUPO = 30;
// Preserva os identificadores: desativar não apaga escolhas históricas.
/**
 * Confere limites, preços e disponibilidade das combinações.
 * @param {Object} grupo Grupo proposto.
 * @returns {Object} Grupo original.
 * @throws {Error} Grupo inválido ou mínimo inviável.
 */
export function validarGrupoOpcoes(grupo) {
  if (
    !grupo ||
    Object.keys(grupo).some((campo) => !CAMPOS_GRUPO.includes(campo)) ||
    !textoObrigatorioValido(grupo.id, MAX_ID_OPCAO) ||
    !textoObrigatorioValido(grupo.name, MAX_NOME_OPCAO) ||
    !Number.isSafeInteger(grupo.minSelections) ||
    !Number.isSafeInteger(grupo.maxSelections) ||
    grupo.minSelections < 0 ||
    grupo.maxSelections < grupo.minSelections ||
    grupo.maxSelections > MAX_OPCOES_GRUPO ||
    (grupo.replacesBasePrice !== undefined && typeof grupo.replacesBasePrice !== "boolean") ||
    !Array.isArray(grupo.options) ||
    !grupo.options.length ||
    grupo.options.length > MAX_OPCOES_GRUPO
  )
    throw new Error(`Confira o grupo e os limites de escolha (0 a ${MAX_OPCOES_GRUPO}).`);
  if (grupo.replacesBasePrice && (grupo.minSelections !== 1 || grupo.maxSelections !== 1))
    throw new Error("Tamanho ou variante deve exigir exatamente uma escolha.");
  const ids = new Set();
  for (const opcao of grupo.options) {
    if (
      !opcao ||
      Object.keys(opcao).some((campo) => !CAMPOS_OPCAO.includes(campo)) ||
      !textoObrigatorioValido(opcao.id, MAX_ID_OPCAO) ||
      ids.has(opcao.id) ||
      !textoObrigatorioValido(opcao.name, MAX_NOME_OPCAO) ||
      !Number.isSafeInteger(opcao.price) ||
      opcao.price < (grupo.replacesBasePrice ? 1 : 0) ||
      opcao.price > MAX_CENTAVOS ||
      typeof opcao.available !== "boolean" ||
      typeof opcao.exclusive !== "boolean"
    )
      throw new Error("Confira nomes, preços e disponibilidade das opções.");
    ids.add(opcao.id);
  }
  const disponiveis = grupo.options.filter((opcao) => opcao.available);
  // Uma opção exclusiva só satisfaz sozinha o mínimo de uma escolha.
  const capacidade = Math.max(
    disponiveis.filter((opcao) => !opcao.exclusive).length,
    disponiveis.some((opcao) => opcao.exclusive) ? 1 : 0,
  );
  if (grupo.minSelections > capacidade)
    throw new Error(
      "As opções disponíveis não atendem ao mínimo exigido. Reduza o mínimo ou reative opções.",
    );
  return grupo;
}
