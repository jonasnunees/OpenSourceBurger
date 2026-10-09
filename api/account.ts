import { requireUser } from '../server/auth.ts';
import { readCustomerRows, writeCustomer } from '../server/database.ts';
import { handleRequest, readBody } from '../server/http.ts';
import { ApiError } from '../src/types/api.ts';

function handler(request: Request) {
  return handleRequest(request, ['GET', 'PUT'], async () => {
    const userId = await requireUser(request);
    if (request.method === 'PUT') {
      const body = await readBody(request);
      if (
        Object.keys(body).some((key) => !['name', 'phone', 'marketing'].includes(key)) ||
        typeof body.name !== 'string' ||
        body.name.trim().length < 3 ||
        body.name.trim().length > 150 ||
        !body.name.trim().includes(' ') ||
        (body.phone !== null &&
          (typeof body.phone !== 'string' || !/^[0-9]{10,11}$/.test(body.phone))) ||
        typeof body.marketing !== 'boolean'
      ) {
        throw new ApiError('INVALID_INPUT', 'Confira os dados informados.', 400);
      }
      return writeCustomer('updateProfile', userId, [
        body.name.trim(),
        body.phone,
        body.marketing,
      ]);
    }
    const [profile] = await readCustomerRows('profiles', userId);
    return profile ?? null;
  });
}

export default { fetch: handler };
