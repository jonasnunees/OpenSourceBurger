/**
 * Consulta, cria e atualiza o perfil do cliente por meio da API.
 * A credencial recebida permite ao servidor identificar quem está solicitando a operação.
 */
import { getApiData, sendApiData } from './api-client.ts';
import type { ApiToken } from './api-client.ts';

export interface Profile {
  id: string;
  name: string;
  phone: string | null;
  marketing: boolean;
}

export function getProfile(token: ApiToken, signal?: AbortSignal): Promise<Profile | null> {
  return getApiData<Profile | null>('/api/account', token, signal);
}

export function createProfile(
  token: ApiToken,
  profile: {
    name: string;
    phone: string;
    birthDate: string;
    marketing: boolean;
    acceptTerms: true;
  },
): Promise<Profile> {
  return sendApiData<Profile>('/api/account', 'POST', profile, token);
}

export function updateProfile(
  token: ApiToken,
  profile: Pick<Profile, 'name' | 'phone' | 'marketing'>,
  signal?: AbortSignal,
): Promise<Profile> {
  return sendApiData<Profile>('/api/account', 'PUT', profile, token, signal);
}
