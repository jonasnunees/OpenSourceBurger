import { checkStaffOrigin, requireStaffIdentity } from '../server/staff-auth.ts';
import { getDatabase } from '../server/database.ts';
import { handleRequest, readBody } from '../server/http.ts';
import { ApiError } from '../src/types/api.ts';

export default {
  fetch(request: Request) {
    return handleRequest(request, ['POST'], async () => {
      checkStaffOrigin(request);
      const userId = await requireStaffIdentity(request);
      const body = await readBody(request);
      if (
        typeof body.action !== 'string' ||
        !body.input ||
        typeof body.input !== 'object' ||
        Array.isArray(body.input)
      )
        throw new ApiError('INVALID_INPUT', 'Dados inválidos.', 400);
      const sql = getDatabase();
      const [, rows] = await sql.transaction([
        sql`SELECT set_config('osb.user_id',${userId},true)`,
        sql`SELECT osb.admin_action(${body.action},${JSON.stringify(body.input)}::jsonb) AS result`,
      ]);
      return rows[0].result;
    });
  },
};
