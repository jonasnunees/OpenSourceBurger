/**
 * Rota /api/products: Fornece os produtos disponíveis para o cardápio.
 * O tratamento HTTP compartilhado padroniza as respostas de sucesso e de erro.
 */
import { readProducts } from '../server/database.ts';
import { handleGet } from '../server/http.ts';

function handler(request: Request) {
  return handleGet(request, readProducts);
}

export default { fetch: handler };
