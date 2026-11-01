/**
 * Centraliza a comunicação entre o navegador e a API, a parte do servidor que recebe pedidos de dados.
 * Define prazo de espera, envia a credencial de acesso quando fornecida e trata respostas de erro.
 */
import { ApiError } from '../types/api.ts';
import type { ApiFailure } from '../types/api.ts';

export type ApiToken = string | (() => Promise<string>);

// A credencial de acesso é fornecida pela integração de login e não é salva no armazenamento local por este módulo.
async function requestApiData<T>(
  path: string,
  token?: ApiToken,
  signal?: AbortSignal,
  method = 'GET',
  input?: unknown,
): Promise<T> {
  if (!/^\/api\/[a-z-]+(?:\?offset=\d+)?$/.test(path)) throw new Error('Invalid API path');
  // Combina o limite de dez segundos com um eventual cancelamento solicitado pela tela.
  const timeout = AbortSignal.timeout(10000);
  const combinedSignal = signal ? AbortSignal.any([timeout, signal]) : timeout;
  // Aceita a credencial pronta ou uma função que obtém uma credencial atualizada antes da consulta.
  const accessToken = typeof token === 'function' ? await token() : token;
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      body: input === undefined ? undefined : JSON.stringify(input),
      headers: {
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(input === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      credentials: 'same-origin',
      signal: combinedSignal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    if (error instanceof ApiError && error.status === 401) throw error;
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
  // Respostas HTTP de erro viram ApiError, com código, mensagem e identificação para diagnóstico.
  if (!response.ok) {
    if (response.status === 401 && token && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('osb-auth-expired'));
    }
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

// Consulta informações sem enviar alterações ao servidor.
export function getApiData<T>(path: string, token?: ApiToken, signal?: AbortSignal): Promise<T> {
  return requestApiData<T>(path, token, signal);
}

// Envia dados para criar, atualizar ou remover informações pela API.
export function sendApiData<T>(
  path: string,
  method: 'POST' | 'PUT' | 'DELETE',
  input: unknown,
  token?: ApiToken,
  signal?: AbortSignal,
): Promise<T> {
  return requestApiData<T>(path, token, signal, method, input);
}
