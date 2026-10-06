import { requireUser } from '../server/auth.ts';
import { readCustomerRows } from '../server/database.ts';
import { handleGet } from '../server/http.ts';

function handler(request: Request) {
  return handleGet(request, async () => readCustomerRows('addresses', await requireUser(request)));
}

export default { fetch: handler };
