import { getApiData } from './api-client';
import type { ApiToken } from './api-client';

export async function getLoyaltyBalance(token: ApiToken, signal?: AbortSignal): Promise<number> {
  const result = await getApiData<{ balance: number }>('/api/loyalty', token, signal);
  if (!Number.isSafeInteger(result.balance) || result.balance < 0)
    throw new Error('Saldo inválido recebido do serviço.');
  return result.balance;
}
