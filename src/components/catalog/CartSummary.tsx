import { useEffect, useState } from 'react';
import { readCart } from '../../services/cart-service';
import { calculateItemTotal, calculateOrderTotals } from '../../utils/cart-calculations';
import { formatCurrency } from '../../utils/format-currency';

export function CartSummary() {
  const [cart, setCart] = useState(readCart);
  useEffect(() => {
    const refresh = () => setCart(readCart());
    window.addEventListener('osb-cart-change', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('osb-cart-change', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  if (!cart.items.length) return null;
  return (
    <section aria-label="Carrinho" className="space-y-3 rounded-xl border border-line p-4">
      <h2 className="text-xl font-bold">Carrinho</h2>
      <p role="status">
        {calculateOrderTotals(cart.items).itemCount} itens ·{' '}
        {formatCurrency(calculateOrderTotals(cart.items).subtotal)}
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
          </li>
        ))}
      </ul>
    </section>
  );
}
