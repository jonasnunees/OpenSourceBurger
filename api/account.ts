import { requireUser } from '../server/auth.ts';
import { readCustomerRows } from '../server/database.ts';
import { handleGet } from '../server/http.ts';

function handler(request: Request) {
  return handleGet(request, async () => {
    const userId = await requireUser(request);
    const [profile] = await readCustomerRows('profiles', userId);
    return profile ?? null;
  });
}

export default { fetch: handler };
