import { ApiError } from '../types/api.ts';
import type { ApiFailure } from '../types/api.ts';

// Token fornecido pela futura integração de login, mantido fora do armazenamento local.
async function requestApiData<T>(
  path: string,
  token?: string,
  signal?: AbortSignal,
  method = 'GET',
  input?: unknown,
): Promise<T> {
  if (!/^\/api\/[a-z-]+$/.test(path)) throw new Error('Invalid API path');
  const timeout = AbortSignal.timeout(10000);
  const combinedSignal = signal ? AbortSignal.any([timeout, signal]) : timeout;
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      body: input === undefined ? undefined : JSON.stringify(input),
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(input === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      credentials: 'same-origin',
      signal: combinedSignal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(
      timeout.aborted ? 'TIMEOUT' : 'NETWORK_ERROR',
      timeout.aborted
        ? 'A conexão demorou demais. Tente novamente.'
        : 'Confira sua conexão e tente novamente.',
    );
  }
  let body: ({ data?: T } & Partial<ApiFailure>) | null;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(
      'INVALID_RESPONSE',
      'O serviço retornou uma resposta inválida.',
      response.status,
    );
  }
  if (!response.ok) {
    throw new ApiError(
      body?.error?.code ?? 'UNAVAILABLE',
      body?.error?.message ?? 'Serviço indisponível.',
      response.status,
      body?.error?.requestId,
    );
  }
  if (!body || !Object.hasOwn(body, 'data')) {
    throw new ApiError(
      'INVALID_RESPONSE',
      'O serviço retornou uma resposta inválida.',
      response.status,
    );
  }
  return body.data as T;
}

export function getApiData<T>(path: string, token?: string, signal?: AbortSignal): Promise<T> {
  return requestApiData<T>(path, token, signal);
}

export function sendApiData<T>(
  path: string,
  method: 'POST' | 'PUT' | 'DELETE',
  input: unknown,
  token?: string,
  signal?: AbortSignal,
): Promise<T> {
  return requestApiData<T>(path, token, signal, method, input);
}
