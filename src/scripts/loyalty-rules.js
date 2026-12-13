/** Recebe centavos inteiros para evitar imprecisão de valores monetários. */
export function calculateLoyaltyPoints(amountCents) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    throw new RangeError("Informe um valor não negativo em centavos inteiros.");
  }
  const wholeReais = Math.floor(amountCents / 100);
  const roundedReais = wholeReais + (amountCents % 100 > 50 ? 1 : 0);
  return Math.floor(roundedReais / 2);
}

function normalize(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}

export function filterRewards(rewards, query) {
  const term = normalize(query);
  return rewards.filter(({ name }) => normalize(name).includes(term));
}

export function rewardIcon(name) {
  const text = normalize(name);
  const icons = [
    ["batata", "🍟"], ["picole", "🍦"], ["sorvete", "🍨"],
    ["acai", "🫐"], ["pacoca", "🍬"], ["refrigerante", "🥤"],
    ["coca", "🥤"], ["copo", "☕"], ["cobertura", "🍫"],
    ["fone", "🎧"], ["caixa de som", "🔊"],
  ];
  return icons.find(([word]) => text.includes(word))?.[1] ?? "🍔";
}
