/**
 * Lê configurações do ambiente e verifica os requisitos da conexão com o banco.
 * Essas configurações são fornecidas fora do código, por exemplo no ambiente de execução.
 */
import { ApiError } from '../src/types/api.ts';

export function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new ApiError('UNAVAILABLE', 'Serviço ainda não configurado.', 503);
  return value;
}

export function databaseUrl(name = 'DATABASE_URL'): string {
  const value = requiredEnv(name);
  const url = new URL(value);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname.endsWith('.neon.tech') ||
    !['require', 'verify-full'].includes(url.searchParams.get('sslmode') ?? '') ||
    (name === 'DATABASE_URL' && decodeURIComponent(url.username) !== 'osb_api')
  ) {
    throw new ApiError('UNAVAILABLE', 'Configuração do banco inválida.', 503);
  }
  return value;
}
