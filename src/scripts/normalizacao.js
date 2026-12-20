/** @file Normalização para pesquisas no cardápio, nos bairros e nos prêmios. */

/**
 * A decomposição Unicode NFD separa letras e marcas combinantes. Remover apenas
 * a faixa original mantém os demais sinais e os espaços internos da pesquisa.
 * @param {string} value Termo digitado ou texto pesquisável.
 * @returns {string} Texto em minúsculas, sem acentos comuns nem espaços nas pontas.
 */
export function normalizeSearch(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}
