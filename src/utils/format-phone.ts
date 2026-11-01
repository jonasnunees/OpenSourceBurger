/**
 * Organiza os dígitos de um telefone em um formato mais fácil de ler.
 */
export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  const local =
    (digits.length === 12 || digits.length === 13) && digits.startsWith('55')
      ? digits.slice(2)
      : digits;
  if (local.length !== 10 && local.length !== 11) return value;
  const split = local.length - 4;
  return `(${local.slice(0, 2)}) ${local.slice(2, split)}-${local.slice(split)}`;
}
