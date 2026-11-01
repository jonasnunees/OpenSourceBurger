/**
 * Rota /api/addresses: Consulta, salva ou remove endereços do cliente autenticado.
 * O tratamento HTTP compartilhado padroniza as respostas de sucesso e de erro.
 */
import { requireUser } from '../server/auth.ts';
import { readCustomerRows, writeCustomer } from '../server/database.ts';
import { handleRequest, readBody } from '../server/http.ts';

function handler(request: Request) {
  return handleRequest(request, ['GET', 'POST', 'DELETE'], async () => {
    const userId = await requireUser(request);
    if (request.method === 'GET') return readCustomerRows('addresses', userId);
    const body = await readBody(request);
    return request.method === 'DELETE'
      ? writeCustomer('deleteAddress', userId, [body.id])
      : writeCustomer('address', userId, [
          body.id ?? null,
          JSON.stringify(body.address),
          body.isPrimary ?? false,
        ]);
  });
}

export default { fetch: handler };
