/** @file Edição de itens e acompanhamentos. */
import { prepareItem } from "./regras-cardapio.js";
import { MAX_OBSERVACAO_ITEM, MAX_UNIDADES_PRODUTO } from "../config/limites-comerciais.js";
import { quantidadeValida, observacaoValida } from "./validacoes-comerciais.js";

// Prepara toda a alteração antes de gravar: se qualquer escolha for inválida,
// o carrinho original permanece intacto, inclusive seus acompanhamentos.
/**
 * Substitui uma linha sem modificar a seleção original.
 * @param {Object[]} selection Carrinho atual.
 * @param {number} index Posição editada.
 * @param {Object} product Produto principal.
 * @param {Object} choices Escolhas por grupo.
 * @param {number} quantity Unidades.
 * @param {string} notes Observação.
 * @param {Object[]} [companions] Acompanhamentos.
 * @param {Object[]} [catalog] Catálogo atual.
 * @returns {Object[]} Nova seleção validada.
 * @throws {Error} Item, quantidade ou personalização inválida.
 */
export function alterarItem(
  selection,
  index,
  product,
  choices,
  quantity,
  notes,
  companions = [],
  catalog = [],
) {
  if (!selection[index] || selection[index].productId !== product.id)
    throw new Error("Item não encontrado.");
  if (!observacaoValida(notes))
    throw new Error(`Use até ${MAX_OBSERVACAO_ITEM} caracteres nas observações.`);
  const result = selection.filter((_, position) => position !== index).map((item) => ({ ...item }));
  /**
   * Agrupa apenas escolhas e observações iguais na cópia do carrinho.
   * @param {Object} linha Inclusão proposta.
   * @param {Object} linha.current Produto do catálogo.
   * @param {Object} linha.selections Escolhas por grupo.
   * @param {number} linha.count Unidades solicitadas.
   * @param {string} [linha.observation] Observação da linha.
   * @returns {void} Atualiza a cópia local.
   * @throws {Error} Escolhas ou quantidade inválidas.
   */
  function incluir({ current, selections, count, observation = "" }) {
    if (!quantidadeValida(count))
      throw new Error(`Informe uma quantidade inteira de 1 a ${MAX_UNIDADES_PRODUTO}.`);
    const prepared = prepareItem(current, selections);
    const total = result
      .filter((item) => item.productId === current.id)
      .reduce((sum, item) => sum + item.quantity, 0);
    if (total + count > MAX_UNIDADES_PRODUTO)
      throw new Error(
        `O limite é de ${MAX_UNIDADES_PRODUTO} unidades de ${current.name}, somando todas as versões.`,
      );
    const updated = { ...prepared, quantity: count, notes: observation.trim() };
    const existing = result.find(
      (item) =>
        item.productId === updated.productId &&
        (item.notes ?? "") === updated.notes &&
        JSON.stringify(item.selections) === JSON.stringify(updated.selections),
    );
    if (existing) existing.quantity += count;
    else result.push(updated);
  }
  incluir({ current: product, selections: choices, count: quantity, observation: notes });
  for (const companion of companions) {
    if (!product.companionIds?.includes(companion.productId))
      throw new Error("Acompanhamento inválido.");
    incluir({
      current: catalog.find((item) => item.id === companion.productId),
      selections: {},
      count: companion.quantity,
    });
  }
  return result;
}
