/**
 * Rota /api/orders: Consulta os pedidos do cliente autenticado, com deslocamento para carregar mais registros.
 * O tratamento HTTP compartilhado padroniza as respostas de sucesso e de erro.
 */
import { requireUser } from '../server/auth.ts';
import { readCustomerRows } from '../server/database.ts';
import { handleGet } from '../server/http.ts';
import { ApiError } from '../src/types/api.ts';

function handler(request: Request) {
  return handleGet(request, async () => {
    const userId = await requireUser(request);
    const raw = new URL(request.url).searchParams.get('offset') ?? '0';
    const offset = Number(raw);
    if (!/^\d+$/.test(raw) || !Number.isSafeInteger(offset))
      throw new ApiError('INVALID_INPUT', 'Página inválida.', 400);
    return readCustomerRows('orders', userId, offset);
  });
}

export default { fetch: handler };
