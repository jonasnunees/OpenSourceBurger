import { sendApiData } from './api-client';
import type { ApiToken } from './api-client';
export function adminAction<T>(
  token: ApiToken | undefined,
  action: string,
  input: object = {},
): Promise<T> {
  return sendApiData<T>('/api/admin', 'POST', { action, input }, token);
}
