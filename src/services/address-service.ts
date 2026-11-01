/**
 * Consulta e mantém os endereços do cliente na API.
 * Confere a estrutura das respostas antes de entregar os endereços às telas.
 */
import { ApiError } from '../types/api.ts';
import type { Address } from '../types/address';
import { validAddress } from './fulfillment-service.ts';
import { getApiData, sendApiData } from './api-client.ts';
import type { ApiToken } from './api-client.ts';

export interface SavedAddress {
  id: string;
  data: Omit<Address, 'id'>;
  isPrimary: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function getAddresses(token: ApiToken, signal?: AbortSignal): Promise<SavedAddress[]> {
  const rows = await getApiData<unknown>('/api/addresses', token, signal);
  if (!Array.isArray(rows)) {
    throw new ApiError('INVALID_RESPONSE', 'O serviço retornou uma resposta inválida.');
  }
  return rows.map((row): SavedAddress => {
    if (
      !isRecord(row) ||
      typeof row.id !== 'string' ||
      !isRecord(row.data) ||
      typeof row.isPrimary !== 'boolean' ||
      !validAddress({ ...row.data, id: row.id })
    ) {
      throw new ApiError('INVALID_RESPONSE', 'O serviço retornou um endereço inválido.');
    }
    const address = { ...row.data, id: row.id } as Address;
    const { id, ...data } = address;
    return {
      id,
      data,
      isPrimary: row.isPrimary,
    };
  });
}

export async function saveAddress(
  token: ApiToken,
  address: Omit<Address, 'id'>,
  options: { id?: string; isPrimary: boolean },
): Promise<void> {
  const result = await sendApiData<unknown>(
    '/api/addresses',
    'POST',
    {
      ...(options.id ? { id: options.id } : {}),
      address,
      isPrimary: options.isPrimary,
    },
    token,
  );
  if (!isRecord(result) || typeof result.id !== 'string') {
    throw new ApiError('INVALID_RESPONSE', 'O serviço retornou uma resposta inválida.');
  }
}

export async function deleteAddress(token: ApiToken, id: string): Promise<void> {
  const deleted = await sendApiData<unknown>('/api/addresses', 'DELETE', { id }, token);
  if (deleted !== true) {
    throw new ApiError('INVALID_RESPONSE', 'O serviço não confirmou a exclusão do endereço.');
  }
}
