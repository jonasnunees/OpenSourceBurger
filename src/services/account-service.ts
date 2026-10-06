import { getApiData } from './api-client.ts';

export interface Profile {
  id: string;
  name: string;
  phone: string | null;
  marketing: boolean;
}

export function getProfile(token: string, signal?: AbortSignal): Promise<Profile | null> {
  return getApiData<Profile | null>('/api/account', token, signal);
}
