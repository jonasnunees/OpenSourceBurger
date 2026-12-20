/** @file Pesquisa, preços e validação do cardápio. */
import { normalizeSearch } from "./normalizacao.js";

export { normalizeSearch };
/**
 * @param {Object[]} products Produtos do catálogo.
 * @param {string} query Termo de pesquisa.
 * @returns {Object[]} Produtos encontrados por nome ou descrição.
 */
export function filterProducts(products, query) {
  const term = normalizeSearch(query);
  return products.filter((product) =>
    normalizeSearch(`${product.name} ${product.description}`).includes(term),
  );
}

/**
 * Um tamanho que substitui o preço base define o menor preço realmente comprável.
 * Nunca transforma valores ausentes ou inválidos em produtos gratuitos.
 * @param {Object} product Produto atual.
 * @returns {number|null} Menor preço válido em centavos.
 */
export function startingPrice(product) {
  const size = product.optionGroups.find((group) => group.replacesBasePrice);
  const prices = size
    ? size.options.filter((option) => option.available).map((option) => option.price)
    : [product.price];
  const valid = prices.filter((price) => Number.isSafeInteger(price) && price > 0);
  return valid.length ? Math.min(...valid) : null;
}

/**
 * Valida cada grupo, inclusive as escolhas exclusivas como "Sem cobertura".
 * Recebe identificadores, não preços informados pela interface ou pelo armazenamento.
 * @param {Object} product Produto atual.
 * @param {Record<string,string[]>} [selections] Opções por grupo.
 * @throws {Error} Produto, preço ou combinação indisponível.
 * @returns {Object} Item validado com preço em centavos.
 */
export function prepareItem(product, selections = {}) {
  if (!product || product.available === false || startingPrice(product) === null)
    throw new Error("Produto indisponível.");
  // Não aceita escolhas de grupos removidos: isso mudaria a variante silenciosamente.
  if (
    !selections ||
    typeof selections !== "object" ||
    Array.isArray(selections) ||
    Object.keys(selections).some((id) => !product.optionGroups.some((group) => group.id === id))
  ) {
    throw new Error("Escolhas não existem mais no catálogo.");
  }
  let price = product.price;
  let extras = 0;
  const names = [];
  const variants = [];
  const addOns = [];
  const validated = {};
  for (const group of product.optionGroups) {
    const { ids, options } = validarEscolhas(group, selections);
    if (group.replacesBasePrice && options.length) {
      price = options[0].price;
      variants.push(options[0].name);
    } else {
      for (const { name, price } of options) {
        extras += price;
        addOns.push({ name, price });
      }
    }
    // A ordem das opções não cria variantes diferentes para a mesma escolha.
    validated[group.id] = group.options
      .filter((option) => ids.includes(option.id))
      .map((option) => option.id);
    names.push(...options.map((option) => option.name));
  }
  price += extras;
  if (!Number.isSafeInteger(price) || price <= 0) throw new Error("Produto sem preço válido.");
  return {
    productId: product.id,
    selections: validated,
    price,
    description: names.join(", "),
    variants,
    addOns,
  };
}

/**
 * Verifica limites e exclusividade antes de calcular o valor do grupo.
 * @param {Object} group Grupo do produto.
 * @param {Object} selections Escolhas por identificador.
 * @returns {Object} Identificadores e opções validadas.
 * @throws {Error} Escolha inválida ou indisponível.
 */
function validarEscolhas(group, selections) {
  const ids = selections[group.id] ?? [];
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length)
    throw new Error("Escolhas inválidas.");
  const options = ids.map((id) =>
    group.options.find((option) => option.id === id && option.available),
  );
  if (options.some((option) => !option)) throw new Error("Opção indisponível.");
  if (ids.length < group.minSelections || ids.length > group.maxSelections) {
    throw new Error(
      `${group.name}: selecione de ${group.minSelections} a ${group.maxSelections} opção(ões).`,
    );
  }
  if (options.length > 1 && options.some((option) => option.exclusive)) {
    throw new Error(`${group.name}: esta opção deve ser escolhida sozinha.`);
  }
  if (options.some((option) => !Number.isSafeInteger(option.price) || option.price < 0)) {
    throw new Error("Opção sem preço válido.");
  }
  return { ids, options };
}
