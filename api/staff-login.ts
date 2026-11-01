import { getDatabase } from '../server/database.ts';
import { handleRequest, readBody } from '../server/http.ts';
import { requiredEnv } from '../server/env.ts';
import {
  checkStaffOrigin,
  createStaffSession,
  staffCookie,
  verifyStaffPassword,
} from '../server/staff-auth.ts';
import { ApiError } from '../src/types/api.ts';
export default {
  async fetch(request: Request) {
    let token = '';
    const response = await handleRequest(request, ['POST', 'DELETE'], async () => {
      checkStaffOrigin(request);
      if (request.method === 'DELETE') return {};
      const input = await readBody(request);
      if (
        !['admin', 'funcionario'].includes(String(input.username)) ||
        typeof input.password !== 'string' ||
        input.password.length > 200
      )
        throw new ApiError('UNAUTHORIZED', 'Usuário ou senha inválidos.', 401);
      const username = String(input.username);
      const sql = getDatabase();
      const attempts = await sql`SELECT osb.staff_login_attempt(${username}) AS allowed`;
      if (!attempts[0].allowed)
        throw new ApiError(
          'FORBIDDEN',
          'Muitas tentativas. Aguarde 15 minutos e tente novamente.',
          403,
        );
      const hash = requiredEnv(
        username === 'admin' ? 'STAFF_ADMIN_PASSWORD_HASH' : 'STAFF_EMPLOYEE_PASSWORD_HASH',
      );
      if (!(await verifyStaffPassword(input.password, hash)))
        throw new ApiError('UNAUTHORIZED', 'Usuário ou senha inválidos.', 401);
      token = await createStaffSession(
        username === 'admin' ? 'portfolio-admin' : 'portfolio-employee',
      );
      return {};
    });
    if (response.ok) response.headers.set('Set-Cookie', staffCookie(request, token));
    return response;
  },
};
