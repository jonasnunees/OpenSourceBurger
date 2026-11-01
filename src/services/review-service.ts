/**
 * Envia a nota e o comentário de avaliação de um pedido à API em nome do cliente conectado.
 */
import { sendApiData } from './api-client.ts';
import type { ApiToken } from './api-client.ts';
import { ApiError } from '../types/api.ts';

export async function submitReview(
  token: ApiToken,
  orderId: string,
  rating: number,
  comment: string,
) {
  if (
    !orderId ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    comment.trim().length > 1000
  )
    throw new ApiError('INVALID_INPUT', 'Escolha uma nota de 1 a 5 e escreva até 1000 caracteres.');
  const result = await sendApiData<{ order_id?: string; rating?: number }>(
    '/api/reviews',
    'POST',
    { orderId, rating, comment: comment.trim() },
    token,
  );
  if (!result || result.order_id !== orderId || result.rating !== rating)
    throw new ApiError(
      'INVALID_RESPONSE',
      'Não foi possível confirmar a avaliação. Atualize o histórico antes de tentar novamente.',
    );
}
