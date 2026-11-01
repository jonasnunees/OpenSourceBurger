/**
 * Guarda e recupera o carrinho no localStorage, o armazenamento local do navegador.
 * Confere os dados salvos antes de usá-los e avisa a interface quando o carrinho muda.
 */
import type { Cart, CartItem } from '../types/cart.ts';
import { calculateOrderTotals, validateQuantity } from '../utils/cart-calculations.ts';

const key = 'osb-react-cart-v1';
const version = 1;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Confere os dados salvos antes de exibi-los ou utilizá-los nos cálculos. */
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
  // Registra os identificadores já encontrados para rejeitar itens duplicados no armazenamento.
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

// Recupera o carrinho salvo; se faltar ou estiver inválido, devolve um carrinho vazio.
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

/** Salva antes de avisar a interface: uma falha na gravação não pode parecer uma alteração concluída. */
function saveCart(items: readonly CartItem[]): void {
  const cart = { version, items, updatedAt: new Date().toISOString() };
  validateCart(cart);
  localStorage.setItem(key, JSON.stringify(cart));
  window.dispatchEvent(new Event('osb-cart-change'));
}

/** Cada inclusão recebe uma identidade própria, mesmo quando o produto é o mesmo. */
export function addCartItem(item: CartItem): void {
  saveCart([...readCart().items, item]);
}

// Altera quantidade e observações apenas do item identificado, mantendo os demais itens.
export function updateCartItem(id: string, changes: Pick<CartItem, 'quantity' | 'notes'>): void {
  const cart = readCart();
  if (!cart.items.some((item) => item.id === id)) throw new Error('Item não encontrado');
  saveCart(
    cart.items.map((item) =>
      item.id === id ? { ...item, quantity: changes.quantity, notes: changes.notes.trim() } : item,
    ),
  );
}

// Exige que o item exista e salva uma nova lista sem ele.
export function removeCartItem(id: string): void {
  const cart = readCart();
  if (!cart.items.some((item) => item.id === id)) throw new Error('Item não encontrado');
  saveCart(cart.items.filter((item) => item.id !== id));
}

// Substitui a personalização de um item existente, sem permitir trocar sua identidade de produto.
export function replaceCartItem(item: CartItem): void {
  const cart = readCart();
  const previous = cart.items.find((value) => value.id === item.id);
  if (!previous || previous.productId !== item.productId) throw new Error('Item não encontrado');
  saveCart(cart.items.map((value) => (value.id === item.id ? item : value)));
}

/** Salva o produto personalizado e seus acompanhamentos separados em uma única gravação. */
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
