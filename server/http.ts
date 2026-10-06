import { randomUUID } from 'node:crypto';
import { ApiError } from '../src/types/api.ts';

export async function handleGet(
  request: Request,
  operation: () => Promise<unknown>,
): Promise<Response> {
  const requestId = randomUUID();
  const headers = { 'Cache-Control': 'no-store', 'X-Request-Id': requestId };
  if (request.method !== 'GET') {
    return Response.json(
      { error: { code: 'METHOD_NOT_ALLOWED', message: 'Método não permitido.', requestId } },
      { status: 405, headers: { ...headers, Allow: 'GET' } },
    );
  }
  try {
    return Response.json({ data: await operation() }, { headers });
  } catch (error) {
    const failure =
      error instanceof ApiError
        ? error
        : new ApiError('UNAVAILABLE', 'Não foi possível carregar os dados. Tente novamente.', 503);
    // Não registrar URLs, tokens, consultas, dados pessoais ou mensagens do driver.
    console.error(JSON.stringify({ requestId, code: failure.code, status: failure.status }));
    return Response.json(
      { error: { code: failure.code, message: failure.message, requestId } },
      { status: failure.status, headers },
    );
  }
}
