export interface AuthSession {
  token: string;
  userId: string;
  name: string;
  email: string;
  expiresAt: number;
}

export type AuthFormInput = {
  name?: string;
  email: string;
  password: string;
  confirmPassword?: string;
};

const STORAGE_KEY = 'osb-react-auth-v1';

function emptySession(): AuthSession | null {
  return null;
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function getStorage(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

export function sessionErrors(input: Partial<AuthFormInput>) {
  const email = normalizeEmail(input.email ?? '');
  const password = input.password ?? '';
  const name = (input.name ?? '').trim();
  const confirmPassword = (input.confirmPassword ?? '').trim();
  return {
    name:
      input.name !== undefined && name.length < 2
        ? 'Informe um nome com pelo menos 2 caracteres.'
        : '',
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Informe um e-mail válido.' : '',
    password:
      input.password !== undefined && password.length < 8
        ? 'A senha deve ter pelo menos 8 caracteres.'
        : '',
    confirmPassword:
      input.confirmPassword !== undefined && confirmPassword !== password
        ? 'A confirmação da senha não confere.'
        : '',
  };
}

export function readSession(): AuthSession | null {
  const storage = getStorage();
  if (!storage) return emptySession();
  try {
    const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null');
    if (
      parsed &&
      typeof parsed === 'object' &&
      'token' in parsed &&
      'userId' in parsed &&
      'name' in parsed &&
      'email' in parsed &&
      'expiresAt' in parsed &&
      typeof (parsed as AuthSession).token === 'string' &&
      typeof (parsed as AuthSession).userId === 'string' &&
      typeof (parsed as AuthSession).name === 'string' &&
      typeof (parsed as AuthSession).email === 'string' &&
      typeof (parsed as AuthSession).expiresAt === 'number'
    ) {
      const session = parsed as AuthSession;
      if (isSessionExpired(session)) {
        clearSession();
        return null;
      }
      return session;
    }
  } catch {
    /* Fall through to a clean empty session. */
  }
  return emptySession();
}

export function saveSession(session: AuthSession) {
  const storage = getStorage();
  if (!storage) return session;
  const next = {
    ...session,
    email: normalizeEmail(session.email),
    name: session.name.trim(),
  };
  storage.setItem(STORAGE_KEY, JSON.stringify(next));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('osb-auth-change'));
  }
  return next;
}

export function clearSession() {
  const storage = getStorage();
  if (storage) storage.removeItem(STORAGE_KEY);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('osb-auth-change'));
  }
}

export function isSessionExpired(session: AuthSession | null) {
  return !session || session.expiresAt <= Date.now();
}

export function getSession() {
  const session = readSession();
  if (isSessionExpired(session)) {
    clearSession();
    return null;
  }
  return session;
}

export async function login(input: { email: string; password: string }) {
  const errors = sessionErrors({ email: input.email, password: input.password });
  if (errors.email || errors.password) {
    throw new Error(errors.email || errors.password);
  }
  const session = {
    token: `osb-session-${Math.random().toString(36).slice(2)}`,
    userId: `user-${Date.now()}`,
    name: normalizeEmail(input.email).split('@')[0] || 'Cliente',
    email: normalizeEmail(input.email),
    expiresAt: Date.now() + 1000 * 60 * 60 * 8,
  };
  return saveSession(session);
}

export async function register(input: { name: string; email: string; password: string }) {
  const errors = sessionErrors({
    name: input.name,
    email: input.email,
    password: input.password,
  });
  if (errors.name || errors.email || errors.password) {
    throw new Error(errors.name || errors.email || errors.password);
  }
  const session = {
    token: `osb-session-${Math.random().toString(36).slice(2)}`,
    userId: `user-${Date.now()}`,
    name: input.name.trim(),
    email: normalizeEmail(input.email),
    expiresAt: Date.now() + 1000 * 60 * 60 * 8,
  };
  return saveSession(session);
}

export async function logout() {
  clearSession();
  return true;
}

export async function recoverPassword(input: { email: string; redirectUrl?: string }) {
  const errors = sessionErrors({ email: input.email, password: '12345678' });
  if (errors.email) throw new Error(errors.email);
  const redirectUrl =
    input.redirectUrl ||
    (typeof window !== 'undefined'
      ? new URL('#/redefinir-senha', window.location.href).toString()
      : 'https://example.com/#/redefinir-senha');
  return {
    email: normalizeEmail(input.email),
    redirectUrl,
    message: 'Se o e-mail estiver cadastrado, enviaremos um link para redefinir a senha.',
  };
}

export async function resetPassword(input: {
  token: string;
  password: string;
  confirmPassword: string;
}) {
  const errors = sessionErrors({
    password: input.password,
    confirmPassword: input.confirmPassword,
  });
  if (!input.token?.trim()) throw new Error('Token de recuperação inválido.');
  if (errors.password || errors.confirmPassword) {
    throw new Error(errors.password || errors.confirmPassword);
  }
  if (typeof window !== 'undefined') {
    const session = getSession();
    if (session) clearSession();
    window.history.replaceState({}, '', '#/login?senha=redefinida');
  }
  return { ok: true, message: 'Sua senha foi redefinida com sucesso.' };
}

export function requireAuth(path: string) {
  if (typeof window === 'undefined') return false;
  const session = getSession();
  if (session) return true;
  const target = `/login?redirect=${encodeURIComponent(path)}`;
  window.location.hash = target;
  return false;
}

export const readAuthSession = readSession;
export const saveAuthSession = saveSession;
export const clearAuthSession = clearSession;
export const authSessionErrors = sessionErrors;
export const isAuthSessionExpired = isSessionExpired;
