/** @file Edição de itens e acompanhamentos. */
import { chaveVariante, quantityOf } from "./selecao-pedido.js";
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
  return prepararAlteracao({ selection, index, product, choices, quantity, notes, companions, catalog });
}

/**
 * Valida a edição e os acompanhamentos em uma cópia isolada, sem persistir a prévia.
 * @param {Object} dados Proposta do editor.
 * @param {Object[]} dados.selection Linhas atuais.
 * @param {number} dados.index Linha substituída.
 * @param {Object} dados.product Produto atual.
 * @param {Object} dados.choices Opções por grupo.
 * @param {number} dados.quantity Quantidade solicitada.
 * @param {string} dados.notes Texto individual.
 * @param {Object[]} [dados.companions] Acompanhamentos solicitados.
 * @param {Object[]} [dados.catalog] Produtos para validar os acompanhamentos.
 * @returns {Object[]} Seleção completa após a edição.
 * @throws {Error} Linha, escolha ou limite inválido.
 */
export function prepararAlteracao({
  selection, index, product, choices, quantity, notes, companions = [], catalog = [],
}) {
  if (!Number.isInteger(index) || !selection[index] || selection[index].productId !== product.id)
    throw new Error("Item não encontrado.");
  if (!observacaoValida(notes))
    throw new Error(`Use até ${MAX_OBSERVACAO_ITEM} caracteres nas observações.`);
  // A quantidade original é liberada antes de somar as demais variantes.
  const result = structuredClone(selection.filter((_, position) => position !== index));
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
    const total = quantityOf(result, current.id);
    if (total + count > MAX_UNIDADES_PRODUTO)
      throw new Error(
        `O limite é de ${MAX_UNIDADES_PRODUTO} unidades de ${current.name}, somando todas as versões.`,
      );
    const updated = { ...prepared, quantity: count, notes: observation.trim() };
    const key = chaveVariante(updated);
    const index = result.findIndex((item) => chaveVariante(item) === key);
    // Mesmo ao agrupar, o preço e os adicionais vêm do catálogo atual.
    if (index >= 0) result[index] = { ...updated, quantity: result[index].quantity + count };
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
