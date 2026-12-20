/** @file Consulta e valida o catálogo público antes de entregá-lo às telas. */
// Mantém o endereço relativo à raiz do projeto, inclusive em subdiretórios.
const endereco = new URL("../../api/produtos", import.meta.url);

/**
 * @param {typeof fetch} [solicitar] Transporte HTTP.
 * @returns {Promise<Object[]>} Somente produtos disponíveis após validar toda a resposta.
 * @throws {Error} Se a consulta falhar ou o catálogo estiver inconsistente.
 */
export async function carregarProdutos(solicitar = fetch) {
  const resposta = await solicitar(endereco, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!resposta.ok) throw new Error("Catálogo indisponível.");
  const conteudo = await resposta.json();
  if (!Array.isArray(conteudo?.dados)) throw new Error("Resposta inválida do catálogo.");
  const ids = new Set();
  for (const produto of conteudo.dados) {
    if (
      !produto ||
      typeof produto.id !== "string" ||
      ids.has(produto.id) ||
      typeof produto.name !== "string" ||
      typeof produto.categoryId !== "string" ||
      !Array.isArray(produto.optionGroups)
    )
      throw new Error("Produto inválido no catálogo.");
    validarGrupos(produto.optionGroups);
    ids.add(produto.id);
  }
  return conteudo.dados.filter((produto) => produto.available === true);
}

/**
 * Identificadores repetidos tornariam ambígua a restauração das escolhas.
 * @param {Object[]} grupos Grupos de um único produto.
 * @returns {void}
 * @throws {Error} Se os grupos ou suas opções forem inválidos ou repetidos.
 */
function validarGrupos(grupos) {
  const groups = new Set();
  for (const group of grupos) {
    if (
      !group ||
      typeof group.id !== "string" ||
      groups.has(group.id) ||
      typeof group.name !== "string" ||
      !Number.isSafeInteger(group.minSelections) ||
      !Number.isSafeInteger(group.maxSelections) ||
      group.minSelections < 0 ||
      group.maxSelections < group.minSelections ||
      !Array.isArray(group.options)
    ) {
      throw new Error("Grupo inválido no catálogo.");
    }
    groups.add(group.id);
    const options = new Set();
    for (const option of group.options) {
      if (
        !option ||
        typeof option.id !== "string" ||
        options.has(option.id) ||
        typeof option.name !== "string"
      ) {
        throw new Error("Opção inválida no catálogo.");
      }
      options.add(option.id);
    }
  }
}

/**
 * @param {Object[]} produtos Catálogo disponível.
 * @param {string[]} categorias Categorias com painel na página.
 * @returns {Object[]} Produtos na ordem da API, sem substituir imagens ou preços.
 */
export function prepararCatalogo(produtos, categorias) {
  return produtos.filter((produto) => categorias.includes(produto.categoryId));
}
