/**
 * Reúne verificações e formatações dos formulários de conta.
 * São funções de cálculo e transformação: não fazem consultas à rede nem salvam dados.
 */
export function passwordRequirements(password: string) {
  return [
    ['Mínimo de 8 caracteres', password.length >= 8],
    ['Uma letra maiúscula', /[A-Z]/.test(password)],
    ['Uma letra minúscula', /[a-z]/.test(password)],
    ['Um número', /\d/.test(password)],
    ['Um caractere especial (!@#$%^&*)', /[!@#$%^&*]/.test(password)],
  ] as const;
}
export function strongPassword(password: string) {
  return passwordRequirements(password).every(([, met]) => met);
}
export function maskPhone(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  return digits.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d)(\d{4})$/, '$1-$2');
}
export function maskPostalCode(value: string) {
  return value
    .replace(/\D/g, '')
    .slice(0, 8)
    .replace(/^(\d{5})(\d)/, '$1-$2');
}
// Aceita destinos internos e impede o retorno às próprias telas de acesso para evitar que o retorno do login leve a outro site.
export function safeAuthRedirect(value: string | null, fallback = '/minha-conta') {
  return value &&
    /^\/(?!\/)/.test(value) &&
    !/[\\#\r\n]/.test(value) &&
    !/^\/(login|cadastro|recuperar-senha|redefinir-senha)(?:\?|$)/.test(value)
    ? value
    : fallback;
}
// Confere o formato, a existência da data e o limite mínimo de idade usado pelo cadastro.
export function validBirthDate(value: string, today = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false;
  const latest = new Date(today);
  latest.setUTCFullYear(latest.getUTCFullYear() - 5);
  return value <= latest.toISOString().slice(0, 10);
}
