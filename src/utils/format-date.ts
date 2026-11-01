/**
 * Transforma datas em texto no padrão brasileiro, respeitando o tratamento de fuso horário.
 */
/** Datas sem horário preservam o dia informado; datas com horário usam o fuso da loja. */
export function formatDate(value: Date | string, timeZone = 'America/Sao_Paulo'): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw new RangeError('Invalid date');
    }
    return new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(date);
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new RangeError('Invalid date');
  return new Intl.DateTimeFormat('pt-BR', { timeZone }).format(date);
}
