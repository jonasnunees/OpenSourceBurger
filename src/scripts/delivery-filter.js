function normalizeSearch(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}

export function filterNeighborhoods(neighborhoods, query) {
  const search = normalizeSearch(query);
  return neighborhoods.filter(({ name }) => normalizeSearch(name).includes(search));
}
