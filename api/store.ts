/**
 * Rota /api/store: Fornece as configurações públicas da loja usadas nas telas e na compra.
 * O tratamento HTTP compartilhado padroniza as respostas de sucesso e de erro.
 */
import { readStore } from '../server/database.ts';
import { handleGet } from '../server/http.ts';
export default {
  fetch(request: Request) {
    return handleGet(request, readStore);
  },
};
