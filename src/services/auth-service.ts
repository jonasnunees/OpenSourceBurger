/**
 * Comunica-se com o serviço de acesso à conta para entrar, cadastrar, sair e recuperar a senha.
 * Converte as respostas desse serviço no formato de sessão usado pelas telas.
 */
import { ApiError } from '../types/api.ts';

export interface AuthSession {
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

const authUrl =
  typeof import.meta.env !== 'undefined' ? import.meta.env.VITE_NEON_AUTH_URL?.trim() : undefined;
function loadAuthClient(url: string) {
  return import('@neondatabase/auth').then(({ createInternalNeonAuth }) =>
    createInternalNeonAuth(url),
  );
}

let authClient: ReturnType<typeof loadAuthClient> | undefined;

// Carrega o cliente de autenticação quando necessário e permite nova tentativa se o carregamento falhar.
async function requireAuthClient() {
  if (!authUrl) {
    throw new ApiError(
      'UNAVAILABLE',
      'O login ainda não está configurado. Tente novamente mais tarde.',
      503,
    );
  }
  authClient ??= loadAuthClient(authUrl).catch((error: unknown) => {
    authClient = undefined;
    throw error;
  });
  return authClient;
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

// Devolve mensagens por campo; uma mensagem vazia indica que a verificação daquele campo passou.
export function sessionErrors(input: Partial<AuthFormInput>) {
  const email = normalizeEmail(input.email ?? '');
  const password = input.password ?? '';
  const name = (input.name ?? '').trim();
  const confirmPassword = input.confirmPassword ?? '';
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

// Consulta o serviço de acesso e só devolve a sessão quando há usuário e prazo de validade vigente.
export async function readSession(): Promise<AuthSession | null> {
  const client = await requireAuthClient();
  const token = await client.getJWTToken();
  if (!token) return null;

  const result = await client.adapter.getSession();
  if (result.error) throw new Error(result.error.message);
  const user = result.data?.user;
  const session = result.data?.session;
  if (!user || !session || session.expiresAt.getTime() <= Date.now()) return null;

  return {
    userId: user.id,
    name: user.name.trim() || user.email.split('@')[0] || 'Cliente',
    email: normalizeEmail(user.email),
    expiresAt: session.expiresAt.getTime(),
  };
}

export async function getSession() {
  try {
    return await readSession();
  } catch (error) {
    if (error instanceof ApiError && error.code === 'UNAVAILABLE') return null;
    throw error;
  }
}

// Obtém a credencial usada nas chamadas protegidas e avisa a interface caso o acesso tenha expirado.
export async function getAuthToken() {
  const token = await (await requireAuthClient()).getJWTToken();
  if (!token) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('osb-auth-expired'));
    }
    throw new ApiError('UNAUTHORIZED', 'Sua sessão expirou. Entre novamente.', 401);
  }
  return token;
}

// Valida os campos e solicita a entrada com e-mail e senha.
export async function login(input: { email: string; password: string }) {
  const errors = sessionErrors(input);
  if (errors.email || errors.password) throw new Error(errors.email || errors.password);
  const client = await requireAuthClient();
  const result = await client.adapter.signIn.email({
    email: normalizeEmail(input.email),
    password: input.password,
  });
  if (result.error) throw new Error(result.error.message);
  const session = await readSession();
  if (!session) throw new Error('Não foi possível iniciar sua sessão. Tente entrar novamente.');
  return session;
}

// Valida os campos e solicita a criação da conta no serviço de autenticação.
export async function register(input: { name: string; email: string; password: string }) {
  const errors = sessionErrors(input);
  if (errors.name || errors.email || errors.password)
    throw new Error(errors.name || errors.email || errors.password);
  const client = await requireAuthClient();
  const result = await client.adapter.signUp.email({
    name: input.name.trim(),
    email: normalizeEmail(input.email),
    password: input.password,
  });
  if (result.error) throw new Error(result.error.message);
  const session = await readSession();
  if (!session) throw new Error('Conta criada. Confirme seu e-mail e entre para continuar.');
  return session;
}

export async function logout() {
  const result = await (await requireAuthClient()).adapter.signOut();
  if (result.error) throw new Error(result.error.message);
  return true;
}

// Solicita o envio das instruções para recuperar a senha do e-mail informado.
export async function recoverPassword(input: { email: string; redirectUrl?: string }) {
  const errors = sessionErrors({ email: input.email });
  if (errors.email) throw new Error(errors.email);
  const result = await (
    await requireAuthClient()
  ).adapter.requestPasswordReset({
    email: normalizeEmail(input.email),
    redirectTo:
      input.redirectUrl ||
      (typeof window !== 'undefined'
        ? new URL('#/redefinir-senha', window.location.href).toString()
        : undefined),
  });
  if (result.error) throw new Error(result.error.message);
  return {
    email: normalizeEmail(input.email),
    redirectUrl: input.redirectUrl,
    message: 'Se o e-mail estiver cadastrado, enviaremos um link para redefinir a senha.',
  };
}

// Envia a nova senha com a credencial de recuperação para autorizar a redefinição.
export async function resetPassword(input: {
  token: string;
  password: string;
  confirmPassword: string;
}) {
  const errors = sessionErrors(input);
  if (!input.token.trim()) throw new Error('Token de recuperação inválido.');
  if (errors.password || errors.confirmPassword)
    throw new Error(errors.password || errors.confirmPassword);
  const result = await (
    await requireAuthClient()
  ).adapter.resetPassword({
    token: input.token,
    newPassword: input.password,
  });
  if (result.error) throw new Error(result.error.message);
  return { ok: true, message: 'Sua senha foi redefinida com sucesso.' };
}

export const clearSession = logout;
export const isSessionExpired = (session: AuthSession | null) =>
  !session || session.expiresAt <= Date.now();
export const readAuthSession = readSession;
export const clearAuthSession = clearSession;
export const authSessionErrors = sessionErrors;
export const isAuthSessionExpired = isSessionExpired;
