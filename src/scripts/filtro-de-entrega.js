// Pesquisa bairros sem depender do HTML, permitindo reutilizar a mesma regra em outras telas.
// Normalizar significa padronizar o texto: separa e remove acentos, usa minúsculas e retira espaços nas pontas.
function normalizeSearch(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}

// Retorna os bairros que contêm o texto procurado. Uma busca vazia mantém todos os bairros.
export function filterNeighborhoods(neighborhoods, query) {
  const search = normalizeSearch(query);
  return neighborhoods.filter(({ name }) => normalizeSearch(name).includes(search));
}
