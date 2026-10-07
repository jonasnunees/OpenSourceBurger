import { useState } from 'react';
import type { Product } from '../../types/product';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { QuantityControl } from '../ui/QuantityControl';
import { createCustomizedItem, toggleOption } from '../../utils/product-customization';
import type { Customization } from '../../utils/product-customization';
import { calculateItemTotal } from '../../utils/cart-calculations';
import { formatCurrency } from '../../utils/format-currency';
import { addCartItem, replaceCartItem } from '../../services/cart-service';
import type { CartItem } from '../../types/cart';

export function ProductCustomization({
  product,
  onClose,
  item,
}: {
  product: Product;
  onClose: () => void;
  item?: CartItem;
}) {
  const [state, setState] = useState<Customization>({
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
  });
  const [error, setError] = useState('');
  let total = null;
  let validation = '';
  try {
    total = calculateItemTotal(createCustomizedItem(product, state, 'preview'));
  } catch (reason) {
    validation = reason instanceof Error ? reason.message : 'Confira suas escolhas';
  }
  return (
    <Modal open title={product.name} onClose={onClose} description={product.description}>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          try {
            const next = createCustomizedItem(product, state, item?.id ?? crypto.randomUUID());
            if (item) replaceCartItem(next);
            else addCartItem(next);
            onClose();
          } catch (reason) {
            setError(
              reason instanceof Error ? reason.message : 'Não foi possível salvar o carrinho',
            );
          }
        }}
      >
        {item && (
          <p className="text-sm text-muted">
            Confira todas as escolhas. Ao salvar, serão aplicadas as opções e os preços atuais do
            cardápio.
          </p>
        )}
        {product.optionGroups.map((group) => (
          <fieldset key={group.id}>
            <legend className="font-bold">
              {group.name} · {group.minSelections > 0 ? 'Obrigatório' : 'Opcional'} · Até{' '}
              {group.maxSelections}
            </legend>
            {group.options.map((option) => (
              <Checkbox
                key={option.id}
                label={`${option.name}${option.price ? ` · ${formatCurrency(option.price)}` : ''}`}
                checked={(state.groups[group.id] ?? []).includes(option.id)}
                onChange={() => {
                  try {
                    const next = toggleOption(group, state.groups[group.id] ?? [], option.id);
                    setState({ ...state, groups: { ...state.groups, [group.id]: next } });
                    setError('');
                  } catch (reason) {
                    setError(reason instanceof Error ? reason.message : 'Limite atingido');
                  }
                }}
              />
            ))}
          </fieldset>
        ))}
        {product.addOns.length > 0 && (
          <fieldset>
            <legend className="font-bold">Adicionais</legend>
            {product.addOns.map((option) => (
              <Checkbox
                key={option.id}
                label={`${option.name} · + ${formatCurrency(option.price)}`}
                disabled={!option.available}
                checked={state.addOns.includes(option.id)}
                onChange={(event) =>
                  setState({
                    ...state,
                    addOns: event.target.checked
                      ? [...state.addOns, option.id]
                      : state.addOns.filter((id) => id !== option.id),
                  })
                }
              />
            ))}
          </fieldset>
        )}
        <label className="block space-y-2">
          Observações
          <textarea
            className="ui-field block w-full"
            maxLength={300}
            rows={3}
            value={state.notes}
            onChange={(event) => setState({ ...state, notes: event.target.value })}
            placeholder="Ex.: sem cebola"
          />
          <span className="text-sm text-muted">{state.notes.length} / 300</span>
        </label>
        <QuantityControl
          label="Quantidade"
          value={state.quantity}
          onChange={(quantity) => setState({ ...state, quantity })}
        />
        <p role="status" className="text-sm text-muted">
          {validation || (total !== null ? `Total: ${formatCurrency(total)}` : '')}
        </p>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <Button type="submit" disabled={total === null}>
          {item ? 'Salvar alterações' : 'Adicionar ao carrinho'}
          {total !== null ? ` · ${formatCurrency(total)}` : ''}
        </Button>
      </form>
    </Modal>
  );
}
