/**
 * Exibe um resumo do carrinho para o cliente acompanhar os itens e continuar a compra.
 */
import { useEffect, useState } from 'react';
import { readCart, removeCartItem, updateCartItem } from '../../services/cart-service';
import { Button } from '../ui/Button';
import { QuantityControl } from '../ui/QuantityControl';
import { Input } from '../ui/Input';
import { EmptyState, Feedback } from '../ui/Feedback';
import { calculateItemTotal, calculateOrderTotals } from '../../utils/cart-calculations';
import { formatCurrency } from '../../utils/format-currency';

export function CartSummary() {
  const [cart, setCart] = useState(readCart);
  const [error, setError] = useState('');
  function change(action: () => void) {
    try {
      action();
      setError('');
    } catch {
      setError('Não foi possível salvar o carrinho. Tente novamente.');
    }
  }
  useEffect(() => {
    const refresh = () => setCart(readCart());
    window.addEventListener('osb-cart-change', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('osb-cart-change', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  const totals = calculateOrderTotals(cart.items);
  if (!cart.items.length)
    return (
      <EmptyState title="Seu carrinho está vazio">
        Escolha um produto no{' '}
        <a href="#/cardapio" className="text-brand underline">
          cardápio
        </a>
        .
      </EmptyState>
    );
  return (
    <section aria-label="Carrinho" className="space-y-3 rounded-xl border border-line p-4">
      <h2 className="text-xl font-bold">Carrinho</h2>
      {error && <Feedback tone="error" title={error} />}
      <p role="status">
        {totals.itemCount} itens · {formatCurrency(totals.total)}
      </p>
      <ul className="space-y-3">
        {cart.items.map((item) => (
          <li key={item.id}>
            <p className="font-bold">
              {item.quantity} × {item.name} · {formatCurrency(calculateItemTotal(item))}
            </p>
            <p className="text-sm text-muted">
              {item.selections.map((option) => option.name).join(', ')}
            </p>
            {item.notes && <p className="text-sm">Obs.: {item.notes}</p>}
            <QuantityControl
              label={`Quantidade de ${item.name}`}
              value={item.quantity}
              onChange={(quantity) =>
                change(() => updateCartItem(item.id, { quantity, notes: item.notes }))
              }
            />
            <Input
              label={`Observações de ${item.name}`}
              defaultValue={item.notes}
              key={`${item.id}-${item.notes}`}
              maxLength={300}
              onBlur={(event) => {
                const input = event.currentTarget;
                change(() =>
                  updateCartItem(item.id, { quantity: item.quantity, notes: input.value }),
                );
                input.value = readCart().items.find((value) => value.id === item.id)?.notes ?? '';
              }}
            />
            <Button
              variant="danger"
              aria-label={`Remover ${item.name}`}
              onClick={() => change(() => removeCartItem(item.id))}
            >
              Remover
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
