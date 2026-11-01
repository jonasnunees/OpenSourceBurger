/**
 * Guarda dados ainda não enviados da compra e do endereço na sessão da aba.
 * Assim, a navegação entre etapas pode recuperar o preenchimento anterior.
 */
import type { Address } from '../types/address';
import type { Payment } from '../types/order';

export interface CheckoutDraft {
  method: Payment['method'];
  brand: string;
  change: string;
  notes: string;
  coupon: string;
  applied: { code: string; subtotal: number; discount: number } | null;
}
const checkoutKey = 'osb-react-checkout-draft-v1';
const addressKey = 'osb-react-address-draft-v1';
export function readCheckoutDraft(): CheckoutDraft {
  const empty: CheckoutDraft = {
    method: 'at-store',
    brand: '',
    change: '',
    notes: '',
    coupon: '',
    applied: null,
  };
  try {
    const value = JSON.parse(sessionStorage.getItem(checkoutKey) ?? 'null') as CheckoutDraft | null;
    if (
      !value ||
      !['at-store', 'cash', 'pix', 'credit-card', 'debit-card'].includes(value.method) ||
      !['brand', 'change', 'notes', 'coupon'].every(
        (key) => typeof value[key as keyof CheckoutDraft] === 'string',
      )
    )
      return empty;
    if (
      value.applied &&
      (!Number.isSafeInteger(value.applied.subtotal) ||
        !Number.isSafeInteger(value.applied.discount) ||
        value.applied.discount < 0 ||
        value.applied.subtotal < 0 ||
        typeof value.applied.code !== 'string')
    )
      value.applied = null;
    return value;
  } catch {
    return empty;
  }
}
export function saveCheckoutDraft(value: CheckoutDraft) {
  sessionStorage.setItem(checkoutKey, JSON.stringify(value));
}
export function clearPurchaseDraft() {
  sessionStorage.removeItem(checkoutKey);
  sessionStorage.removeItem(addressKey);
}
export function readAddressDraft(): Address | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(addressKey) ?? 'null') as Address | null;
    return value &&
      [value.complement, value.reference].every(
        (field) => field === undefined || typeof field === 'string',
      ) &&
      ['id', 'recipient', 'postalCode', 'street', 'number', 'neighborhood', 'city', 'state'].every(
        (key) => typeof value[key as keyof Address] === 'string',
      )
      ? value
      : null;
  } catch {
    return null;
  }
}
export function saveAddressDraft(value: Address) {
  sessionStorage.setItem(addressKey, JSON.stringify(value));
}
