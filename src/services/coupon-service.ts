/**
 * Padroniza códigos de cupom, consulta sua validade no servidor e guarda a seleção da compra.
 */
import { sendApiData } from './api-client.ts';
import type { ApiToken } from './api-client.ts';
import { ApiError } from '../types/api.ts';
import { readCheckoutDraft, saveCheckoutDraft } from './purchase-draft-service.ts';

export function normalizeCouponCode(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, '');
}
export async function validateCoupon(code: string, subtotal: number, token: ApiToken) {
  const normalized = normalizeCouponCode(code);
  if (!normalized) throw new Error('Digite o código do cupom.');
  try {
    const result = await sendApiData<{ discount: number }>(
      '/api/coupons',
      'POST',
      { code: normalized, subtotal },
      token,
    );
    if (!Number.isSafeInteger(result.discount) || result.discount < 0 || result.discount > subtotal)
      throw new Error('Resposta inválida');
    return { code: normalized, subtotal, discount: result.discount };
  } catch (error) {
    if (error instanceof ApiError && error.code === 'INVALID_INPUT')
      throw new Error('Cupom inválido.', { cause: error });
    throw new Error('Não foi possível validar o cupom agora. Tente novamente.', { cause: error });
  }
}
export function saveCoupon(
  applied: ReturnType<typeof readCheckoutDraft>['applied'],
  notify = true,
) {
  const draft = readCheckoutDraft();
  saveCheckoutDraft({ ...draft, coupon: applied?.code ?? '', applied });
  if (notify) window.dispatchEvent(new Event('osb-coupon-change'));
}
