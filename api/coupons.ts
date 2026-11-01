/**
 * Rota /api/coupons: Valida um cupom e calcula seu desconto para o cliente autenticado.
 * O tratamento HTTP compartilhado padroniza as respostas de sucesso e de erro.
 */
import { requireUser } from '../server/auth.ts';
import { writeCustomer } from '../server/database.ts';
import { handleRequest, readBody } from '../server/http.ts';
export default {
  fetch(request: Request) {
    return handleRequest(request, ['POST'], async () => {
      const userId = await requireUser(request);
      const body = await readBody(request);
      return writeCustomer('coupon', userId, [body.code, body.subtotal]);
    });
  },
};
