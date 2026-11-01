/**
 * Rota /api/account: Consulta, cria ou atualiza o perfil do cliente após validar sua credencial e os dados enviados.
 * O tratamento HTTP compartilhado padroniza as respostas de sucesso e de erro.
 */
import { requireUser } from '../server/auth.ts';
import { readCustomerRows, writeCustomer } from '../server/database.ts';
import { handleRequest, readBody } from '../server/http.ts';
import { ApiError } from '../src/types/api.ts';

function handler(request: Request) {
  return handleRequest(request, ['GET', 'POST', 'PUT'], async () => {
    const userId = await requireUser(request);
    if (request.method === 'POST') {
      const body = await readBody(request);
      const birthDate = body.birthDate;
      const latestAllowedBirthDate = new Date();
      latestAllowedBirthDate.setUTCFullYear(latestAllowedBirthDate.getUTCFullYear() - 5);
      const latestAllowed = latestAllowedBirthDate.toISOString().slice(0, 10);
      if (
        Object.keys(body).some(
          (key) => !['name', 'phone', 'birthDate', 'marketing', 'acceptTerms'].includes(key),
        ) ||
        typeof body.name !== 'string' ||
        body.name.trim().length < 3 ||
        body.name.trim().length > 150 ||
        typeof body.phone !== 'string' ||
        !/^[0-9]{10,11}$/.test(body.phone) ||
        typeof birthDate !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(birthDate) ||
        Number.isNaN(Date.parse(`${birthDate}T00:00:00Z`)) ||
        new Date(`${birthDate}T00:00:00Z`).toISOString().slice(0, 10) !== birthDate ||
        birthDate > latestAllowed ||
        typeof body.marketing !== 'boolean' ||
        body.acceptTerms !== true
      ) {
        throw new ApiError('INVALID_INPUT', 'Confira os dados do perfil e aceite os termos.', 400);
      }
      return writeCustomer('profile', userId, [
        body.name.trim(),
        body.phone,
        birthDate,
        body.marketing,
        body.acceptTerms,
      ]);
    }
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
      return writeCustomer('updateProfile', userId, [body.name.trim(), body.phone, body.marketing]);
    }
    const [profile] = await readCustomerRows('profiles', userId);
    return profile ?? null;
  });
}

export default { fetch: handler };
