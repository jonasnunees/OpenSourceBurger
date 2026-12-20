/** @file Pesquisa de bairros por nome. */
import { normalizeSearch } from "./normalizacao.js";
/**
 * @param {Object[]} neighborhoods Bairros disponíveis.
 * @param {string} query Termo de pesquisa.
 * @returns {Object[]} Bairros correspondentes.
 */
export function filterNeighborhoods(neighborhoods, query) {
  const search = normalizeSearch(query);
  return neighborhoods.filter(({ name }) => normalizeSearch(name).includes(search));
}
