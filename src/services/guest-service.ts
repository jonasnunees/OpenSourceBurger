/**
 * Valida e guarda os dados de identificação de quem compra como visitante.
 * O rascunho usa sessionStorage, o armazenamento associado à sessão da aba.
 */
export interface Guest {
  name: string;
  phone: string;
}
const key = 'osb-react-guest-v1';
const empty = (): Guest => ({ name: '', phone: '' });

export function guestErrors(guest: Guest) {
  return {
    name: guest.name.trim().length < 3 ? 'Informe seu nome com pelo menos 3 caracteres.' : '',
    phone: !/^\d{10,11}$/.test(guest.phone.replace(/\D/g, ''))
      ? 'Informe um telefone com DDD, com 10 ou 11 dígitos.'
      : '',
  };
}

export function formatGuestPhone(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length < 3) return digits;
  const body = digits.slice(2);
  const split = digits.length === 11 ? 5 : 4;
  return `(${digits.slice(0, 2)}) ${body.slice(0, split)}${body.length > split ? `-${body.slice(split)}` : ''}`;
}

export function readGuest(): Guest {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (
      value &&
      typeof value === 'object' &&
      'name' in value &&
      'phone' in value &&
      typeof value.name === 'string' &&
      typeof value.phone === 'string'
    )
      return { name: value.name, phone: value.phone };
  } catch {
    /* Se o armazenamento estiver ausente ou indisponível, começa com um rascunho vazio. */
  }
  return empty();
}

export function saveGuestDraft(guest: Guest) {
  sessionStorage.setItem(key, JSON.stringify({ name: guest.name, phone: guest.phone }));
}

export function saveGuest(guest: Guest) {
  const errors = guestErrors(guest);
  if (errors.name || errors.phone) throw new Error('Dados do visitante inválidos.');
  saveGuestDraft({ name: guest.name.trim(), phone: guest.phone.replace(/\D/g, '') });
}
