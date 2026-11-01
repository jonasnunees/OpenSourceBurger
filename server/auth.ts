/**
 * Confere a credencial enviada à API antes de identificar o cliente.
 * A identidade usada pelo servidor vem da credencial validada, e não de um campo livre da solicitação.
 */
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { ApiError } from '../src/types/api.ts';
import { requiredEnv } from './env.ts';

const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

export async function requireUser(request: Request): Promise<string> {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ') || header.length > 16384) {
    throw new ApiError('UNAUTHORIZED', 'Entre na sua conta para continuar.', 401);
  }
  const issuer = requiredEnv('AUTH_ISSUER');
  const audience = requiredEnv('AUTH_AUDIENCE');
  const jwksUrl = requiredEnv('AUTH_JWKS_URL');
  if (new URL(jwksUrl).protocol !== 'https:') {
    throw new ApiError('UNAVAILABLE', 'Autenticação ainda não configurada.', 503);
  }
  let keys = keySets.get(jwksUrl);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(jwksUrl), { timeoutDuration: 5000 });
    keySets.set(jwksUrl, keys);
  }
  try {
    const { payload } = await jwtVerify(header.slice(7), keys, {
      issuer,
      audience,
      algorithms: ['RS256', 'ES256', 'EdDSA'],
      requiredClaims: ['sub', 'exp', 'iat'],
    });
    if (!payload.sub || payload.sub.length > 200) throw new Error('Invalid subject');
    return payload.sub;
  } catch (error) {
    // Indisponibilidade do provedor é diferente de uma sessão inválida.
    const code = (error as { code?: string }).code;
    if (code === 'ERR_JWKS_TIMEOUT' || error instanceof TypeError) {
      throw new ApiError('UNAVAILABLE', 'Não foi possível verificar sua sessão.', 503);
    }
    throw new ApiError('UNAUTHORIZED', 'Sua sessão expirou. Entre novamente.', 401);
  }
}
