import { requireUser } from '../server/auth.ts';
import { writeCustomer } from '../server/database.ts';
import { handleRequest, readBody } from '../server/http.ts';
export default {
  fetch(request: Request) {
    return handleRequest(request, ['POST'], async () => {
      const userId = await requireUser(request);
      const body = await readBody(request);
      return writeCustomer('review', userId, [body.orderId, body.rating, body.comment ?? '']);
    });
  },
};
