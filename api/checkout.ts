/**
 * Rota /api/checkout: Recebe a tentativa de compra e a encaminha à função de registro do pedido no banco.
 * Aceita visitante sem credencial; quando há credencial, ela precisa ser validada.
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
      return writeCustomer('checkout', userId, [body.requestKey, JSON.stringify(body.order)]);
    });
  },
};
