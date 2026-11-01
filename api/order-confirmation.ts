/**
 * Rota /api/order-confirmation: Recupera o comprovante usando a chave da tentativa de compra e a identidade aplicável.
 * O tratamento HTTP compartilhado padroniza as respostas de sucesso e de erro.
 */
import { requireUser } from '../server/auth.ts';
import { writeCustomer } from '../server/database.ts';
import { handleRequest, readBody } from '../server/http.ts';

export default {
  fetch(request: Request) {
    return handleRequest(request, ['POST'], async () => {
      const userId = request.headers.has('authorization') ? await requireUser(request) : null;
      const body = await readBody(request);
      const result = await writeCustomer('confirmation', userId, [body.requestKey]);
      return result.receipt;
    });
  },
};
