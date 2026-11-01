/**
 * Rota /api/loyalty: Consulta o saldo de fidelidade do cliente após validar sua credencial.
 * O tratamento HTTP compartilhado padroniza as respostas de sucesso e de erro.
 */
import { requireUser } from '../server/auth.ts';
import { readLoyalty } from '../server/database.ts';
import { handleGet } from '../server/http.ts';
export default {
  fetch(request: Request) {
    return handleGet(request, async () => readLoyalty(await requireUser(request)));
  },
};
