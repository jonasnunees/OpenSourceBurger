/**
 * Traduz escolhas de personalização em um item do carrinho.
 * Valida as opções e recupera escolhas anteriores quando o cliente edita um item.
 */
import type { Product, ProductOptionGroup } from '../types/product.ts';
import type { CartItem } from '../types/cart.ts';
import { money } from './money.ts';
import { validateQuantity } from './cart-calculations.ts';

export type Customization = {
  groups: Record<string, string[]>;
  addOns: string[];
  notes: string;
  quantity: number;
};

// Reconstrói as escolhas de um item em edição ou prepara as escolhas iniciais para um produto novo.
export function restoreCustomization(product: Product, item?: CartItem): Customization {
  const known = new Set(
    [...product.optionGroups.flatMap((group) => group.options), ...product.addOns].map(
      (option) => option.id,
    ),
  );
  if (item?.selections.some((option) => !known.has(option.id)))
    throw new Error(
      'Uma opção deste item não está mais no cardápio. Confira as escolhas antes de salvar.',
    );
  return {
    groups: Object.fromEntries(
      product.optionGroups.map((group) => [
        group.id,
        group.options
          .filter((option) => item?.selections.some((selection) => selection.id === option.id))
          .map((option) => option.id),
      ]),
    ),
    addOns: product.addOns
      .filter((option) => item?.selections.some((selection) => selection.id === option.id))
      .map((option) => option.id),
    notes: item?.notes ?? '',
    quantity: item?.quantity ?? 1,
  };
}

// Marca ou desmarca uma opção respeitando o limite de escolhas do grupo.
export function toggleOption(group: ProductOptionGroup, selected: string[], id: string): string[] {
  if (selected.includes(id)) return selected.filter((value) => value !== id);
  const option = group.options.find((value) => value.id === id);
  if (!option) throw new Error('Opção inválida');
  if (option.exclusive || group.maxSelections === 1) return [id];
  const next = selected.filter(
    (value) => !group.options.find((item) => item.id === value)?.exclusive,
  );
  if (next.length >= group.maxSelections)
    throw new Error(`Escolha até ${group.maxSelections} opções em ${group.name}`);
  return [...next, id];
}

// Confere as escolhas obrigatórias e monta o item que poderá ser salvo no carrinho.
export function createCustomizedItem(product: Product, state: Customization, id: string): CartItem {
  if (!product.available) throw new Error('Produto indisponível');
  validateQuantity(state.quantity);
  if (state.quantity > 99) throw new Error('Quantidade máxima: 99');
  if (state.notes.length > 300) throw new Error('Observações devem ter até 300 caracteres');
  if (
    Object.keys(state.groups).some((key) => !product.optionGroups.some((group) => group.id === key))
  )
    throw new Error('Grupo inválido');
  let basePrice = product.price;
  const selections = [];
  for (const group of product.optionGroups) {
    const ids = state.groups[group.id] ?? [];
    const options = ids.map((value) => group.options.find((option) => option.id === value));
    if (new Set(ids).size !== ids.length || options.some((option) => !option))
      throw new Error('Opção inválida');
    if (ids.length < group.minSelections || ids.length > group.maxSelections)
      throw new Error(
        `Escolha de ${group.minSelections} a ${group.maxSelections} opções em ${group.name}`,
      );
    if (options.some((option) => option?.exclusive) && ids.length > 1)
      throw new Error(`Escolha exclusiva em ${group.name}`);
    for (const option of options) {
      if (!option) continue;
      if (group.replacesBasePrice) {
        if (ids.length !== 1) throw new Error('Escolha um tamanho');
        basePrice = option.price;
        selections.push({ ...option, price: money(0) });
      } else selections.push({ ...option });
    }
  }
  if (new Set(state.addOns).size !== state.addOns.length) throw new Error('Adicional duplicado');
  for (const value of state.addOns) {
    const addOn = product.addOns.find((option) => option.id === value && option.available);
    if (!addOn) throw new Error('Adicional indisponível');
    selections.push({ ...addOn });
  }
  return {
    id,
    productId: product.id,
    name: product.name,
    basePrice,
    quantity: state.quantity,
    selections,
    notes: state.notes.trim(),
  };
}
