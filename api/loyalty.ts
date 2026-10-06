import { requireUser } from '../server/auth.ts';
import { readLoyalty } from '../server/database.ts';
import { handleGet } from '../server/http.ts';
export default {
  fetch(request: Request) {
    return handleGet(request, async () => readLoyalty(await requireUser(request)));
  },
};
