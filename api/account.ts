import { requireUser } from '../server/auth.ts';
import { readCustomerRows, writeCustomer } from '../server/database.ts';
import { handleRequest, readBody } from '../server/http.ts';

function handler(request: Request) {
  return handleRequest(request, ['GET', 'PUT'], async () => {
    const userId = await requireUser(request);
    if (request.method === 'PUT') {
      const body = await readBody(request);
      return writeCustomer('profile', userId, [
        body.name,
        body.phone,
        body.birthDate,
        body.marketing,
        body.acceptTerms,
      ]);
    }
    const [profile] = await readCustomerRows('profiles', userId);
    return profile ?? null;
  });
}

export default { fetch: handler };
