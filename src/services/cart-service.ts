import type { Cart, CartItem } from '../types/cart.ts';
import { calculateOrderTotals, validateQuantity } from '../utils/cart-calculations.ts';

const key = 'osb-react-cart-v1';
const version = 1;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validate persisted snapshots before they reach rendering or arithmetic. */
function validateCart(value: unknown): asserts value is Cart {
  if (
    !record(value) ||
    !Array.isArray(value.items) ||
    typeof value.updatedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.updatedAt)) ||
    (value.version !== undefined && value.version !== version)
  ) {
    throw new Error('Carrinho salvo incompatível');
  }
  const ids = new Set<string>();
  for (const item of value.items) {
    if (
      !record(item) ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      ids.has(item.id) ||
      typeof item.productId !== 'string' ||
      !item.productId.trim() ||
      typeof item.name !== 'string' ||
      !item.name.trim() ||
      typeof item.notes !== 'string' ||
      item.notes.length > 300 ||
      typeof item.basePrice !== 'number' ||
      typeof item.quantity !== 'number' ||
      !Array.isArray(item.selections)
    ) {
      throw new Error('Item do carrinho inválido');
    }
    validateQuantity(item.quantity);
    if (item.quantity > 99) throw new Error('Quantidade máxima: 99');
    ids.add(item.id);
    for (const option of item.selections) {
      if (
        !record(option) ||
        typeof option.id !== 'string' ||
        !option.id.trim() ||
        typeof option.name !== 'string' ||
        !option.name.trim() ||
        typeof option.price !== 'number' ||
        (option.exclusive !== undefined && typeof option.exclusive !== 'boolean')
      ) {
        throw new Error('Personalização inválida');
      }
    }
  }
  calculateOrderTotals(value.items as CartItem[]);
}

export function readCart(): Cart {
  const empty: Cart = { items: [], updatedAt: new Date().toISOString() };
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return empty;
    const cart: unknown = JSON.parse(raw);
    validateCart(cart);
    return { items: cart.items, updatedAt: cart.updatedAt };
  } catch {
    return empty;
  }
}

/** Save first; failed persistence must not publish a successful change. */
function saveCart(items: readonly CartItem[]): void {
  const cart = { version, items, updatedAt: new Date().toISOString() };
  validateCart(cart);
  localStorage.setItem(key, JSON.stringify(cart));
  window.dispatchEvent(new Event('osb-cart-change'));
}

/** Each addition has its own identity, even for the same product. */
export function addCartItem(item: CartItem): void {
  saveCart([...readCart().items, item]);
}

export function updateCartItem(id: string, changes: Pick<CartItem, 'quantity' | 'notes'>): void {
  const cart = readCart();
  if (!cart.items.some((item) => item.id === id)) throw new Error('Item não encontrado');
  saveCart(
    cart.items.map((item) =>
      item.id === id ? { ...item, quantity: changes.quantity, notes: changes.notes.trim() } : item,
    ),
  );
}

export function removeCartItem(id: string): void {
  const cart = readCart();
  if (!cart.items.some((item) => item.id === id)) throw new Error('Item não encontrado');
  saveCart(cart.items.filter((item) => item.id !== id));
}

export function replaceCartItem(item: CartItem): void {
  const cart = readCart();
  const previous = cart.items.find((value) => value.id === item.id);
  if (!previous || previous.productId !== item.productId) throw new Error('Item não encontrado');
  saveCart(cart.items.map((value) => (value.id === item.id ? item : value)));
}

/** Commit the main variant and independent companions in one storage write. */
export function saveCustomization(
  item: CartItem,
  companions: readonly CartItem[],
  editing: boolean,
): void {
  const cart = readCart();
  if (
    editing &&
    !cart.items.some((previous) => previous.id === item.id && previous.productId === item.productId)
  )
    throw new Error('Item não encontrado');
  saveCart([
    ...(editing
      ? cart.items.map((previous) => (previous.id === item.id ? item : previous))
      : [...cart.items, item]),
    ...companions,
  ]);
}
