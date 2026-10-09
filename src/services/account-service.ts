import { getApiData, sendApiData } from './api-client.ts';

export interface Profile {
  id: string;
  name: string;
  phone: string | null;
  marketing: boolean;
}

export function getProfile(token: string, signal?: AbortSignal): Promise<Profile | null> {
  return getApiData<Profile | null>('/api/account', token, signal);
}

export function updateProfile(
  token: string,
  profile: Pick<Profile, 'name' | 'phone' | 'marketing'>,
  signal?: AbortSignal,
): Promise<Profile> {
  return sendApiData<Profile>('/api/account', 'PUT', profile, token, signal);
}
