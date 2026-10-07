import type { Cart, CartItem } from '../types/cart.ts';
import { calculateOrderTotals } from '../utils/cart-calculations.ts';

const key = 'osb-react-cart-v1';
export function readCart(): Cart {
  const empty: Cart = { items: [], updatedAt: new Date().toISOString() };
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return empty;
    const cart = JSON.parse(raw) as Cart;
    calculateOrderTotals(cart.items);
    return cart;
  } catch {
    return empty;
  }
}
export function addCartItem(item: CartItem): void {
  const cart = readCart();
  const next = { items: [...cart.items, item], updatedAt: new Date().toISOString() };
  calculateOrderTotals(next.items);
  localStorage.setItem(key, JSON.stringify(next));
  window.dispatchEvent(new Event('osb-cart-change'));
}
