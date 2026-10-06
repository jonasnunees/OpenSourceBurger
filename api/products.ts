import { readProducts } from '../server/database.ts';
import { handleGet } from '../server/http.ts';

function handler(request: Request) {
  return handleGet(request, readProducts);
}

export default { fetch: handler };
