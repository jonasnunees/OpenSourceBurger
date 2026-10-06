import { readStore } from '../server/database.ts';
import { handleGet } from '../server/http.ts';
export default {
  fetch(request: Request) {
    return handleGet(request, readStore);
  },
};
