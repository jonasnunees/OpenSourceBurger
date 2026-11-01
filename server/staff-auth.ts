import { scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { SignJWT, jwtVerify } from 'jose';
import { ApiError } from '../src/types/api.ts';
import { requiredEnv } from './env.ts';
import { requireUser } from './auth.ts';
const derive = promisify(scrypt);
const COOKIE = 'osb_staff';
function signingKey() {
  const secret = requiredEnv('STAFF_SESSION_SECRET');
  if (secret.length < 32)
    throw new ApiError('UNAVAILABLE', 'Acesso da equipe ainda não configurado.', 503);
  return new TextEncoder().encode(secret);
}
export async function verifyStaffPassword(password: string, encoded: string): Promise<boolean> {
  const [salt, hash] = encoded.split(':');
  if (!salt || !hash || !/^[a-f0-9]{128}$/.test(hash)) return false;
  const actual = (await derive(password, salt, 64)) as Buffer;
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}
export async function createStaffSession(userId: string) {
  return new SignJWT({ purpose: 'staff' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer('osb-staff')
    .setAudience('osb-admin')
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(signingKey());
}
export async function requireStaffIdentity(request: Request) {
  const cookie = request.headers
    .get('cookie')
    ?.split(';')
    .map((v) => v.trim())
    .find((v) => v.startsWith(COOKIE + '='))
    ?.slice(COOKIE.length + 1);
  if (!cookie) return requireUser(request);
  try {
    const { payload } = await jwtVerify(cookie, signingKey(), {
      algorithms: ['HS256'],
      issuer: 'osb-staff',
      audience: 'osb-admin',
      requiredClaims: ['sub', 'exp', 'iat'],
    });
    if (payload.purpose !== 'staff' || !payload.sub) throw new Error('Invalid session');
    return payload.sub;
  } catch {
    throw new ApiError('UNAUTHORIZED', 'Sua sessão da equipe expirou. Entre novamente.', 401);
  }
}
export function staffCookie(request: Request, token: string) {
  return `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${token ? '3600' : '0'}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;
}
export function checkStaffOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host)
    throw new ApiError('FORBIDDEN', 'Origem não permitida.', 403);
}
