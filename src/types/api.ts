/**
 * Descreve as falhas da comunicação com o servidor e o objeto de erro usado para transportá-las.
 * Tipos são contratos verificados durante o desenvolvimento; não executam operações por si mesmos.
 */
export type ApiErrorCode =
  | 'INVALID_INPUT'
  | 'CONFLICT'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'UNAVAILABLE'
  | 'INVALID_RESPONSE'
  | 'NETWORK_ERROR'
  | 'TIMEOUT';

export interface ApiFailure {
  error: { code: ApiErrorCode; message: string; requestId?: string };
}

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly requestId?: string;

  constructor(code: ApiErrorCode, message: string, status = 0, requestId?: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.requestId = requestId;
  }
}
