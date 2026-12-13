// Mantém o endereço relativo à raiz do projeto, inclusive em subdiretórios.
const endereco = new URL("../../api/produtos", import.meta.url);

export async function carregarProdutos(solicitar = fetch) {
  const resposta = await solicitar(endereco, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!resposta.ok) throw new Error("Catálogo indisponível.");
  const conteudo = await resposta.json();
  if (!Array.isArray(conteudo.dados)) throw new Error("Resposta inválida do catálogo.");
  const ids = new Set();
  for (const produto of conteudo.dados) {
    if (!produto || typeof produto.id !== "string" || ids.has(produto.id) ||
        typeof produto.name !== "string" || typeof produto.categoryId !== "string" ||
        !Array.isArray(produto.optionGroups)) throw new Error("Produto inválido no catálogo.");
    const groups = new Set();
    for (const group of produto.optionGroups) {
      if (!group || typeof group.id !== "string" || groups.has(group.id) ||
          typeof group.name !== "string" || !Number.isSafeInteger(group.minSelections) ||
          !Number.isSafeInteger(group.maxSelections) || group.minSelections < 0 ||
          group.maxSelections < group.minSelections || !Array.isArray(group.options)) {
        throw new Error("Grupo inválido no catálogo.");
      }
      groups.add(group.id);
      const options = new Set();
      for (const option of group.options) {
        if (!option || typeof option.id !== "string" || options.has(option.id) || typeof option.name !== "string") {
          throw new Error("Opção inválida no catálogo.");
        }
        options.add(option.id);
      }
    }
    ids.add(produto.id);
  }
  return conteudo.dados.filter((produto) => produto.available === true);
}

// O banco define os dados comerciais. A apresentação local fornece apenas
// imagens; produtos novos sem imagem continuam aparecendo com aviso textual.
export function prepararCatalogo(produtos, categorias) {
  return produtos.filter((produto) => categorias.includes(produto.categoryId));
}
