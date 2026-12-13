import { loyaltyPolicy } from "../config/politica-de-fidelidade.js";

/** Recebe centavos inteiros para evitar imprecisão de valores monetários. */
export function calculateLoyaltyPoints(amountCents) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    throw new RangeError("Informe um valor não negativo em centavos inteiros.");
  }
  const wholeReais = Math.floor(amountCents / 100);
  const roundedReais = wholeReais + (amountCents % 100 > 50 ? 1 : 0);
  return Math.floor(roundedReais * 100 / loyaltyPolicy.earningUnitCents);
}

function normalize(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}

export function filterRewards(rewards, query) {
  const term = normalize(query);
  return rewards.filter(({ name }) => normalize(name).includes(term));
}

/** Retorna null para preços ausentes ou inválidos; nunca cria resgates gratuitos. */
export function calculateRewardPoints(priceCents, policy = loyaltyPolicy) {
  const { earningUnitCents, returnBasisPoints, pointsStep } = policy;
  if (![earningUnitCents, returnBasisPoints, pointsStep].every(
    (value) => Number.isSafeInteger(value) && value > 0,
  ) || returnBasisPoints > 10000) {
    throw new RangeError("Configuração de fidelidade inválida.");
  }
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) return null;
  // BigInt mantém o arredondamento exato mesmo nos limites dos múltiplos.
  const numerator = BigInt(priceCents) * 10000n;
  const denominator = BigInt(earningUnitCents) * BigInt(returnBasisPoints) * BigInt(pointsStep);
  const points = ((numerator + denominator - 1n) / denominator) * BigInt(pointsStep);
  return points <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(points) : null;
}

/** Recalcular com o catálogo atualizado mantém preços e pontos sincronizados. */
export function priceRewards(definitions, products, policy = loyaltyPolicy) {
  const byId = new Map(products.map((product) => [product.id, product]));
  return definitions.map((reward) => {
    let unitPrice = reward.referencePriceCents;
    if (reward.productIds?.length) {
      const prices = reward.productIds.map((id) => {
        const product = byId.get(id);
        if (!product) return null;
        if (!reward.optionId) return product.price;
        return product.optionGroups?.flatMap((group) => group.options)
          .find((option) => option.id === reward.optionId)?.price;
      });
      // Usa o maior preço entre variantes elegíveis para manter o retorno no limite.
      unitPrice = prices.every((price) => Number.isSafeInteger(price) && price > 0)
        ? Math.max(...prices) : null;
    }
    const priceCents = Number.isSafeInteger(unitPrice) && unitPrice > 0
      && Number.isSafeInteger(reward.quantity) && reward.quantity > 0
      ? unitPrice * reward.quantity : null;
    const requiredPoints = calculateRewardPoints(priceCents, policy);
    return { ...reward, requiredPoints, available: requiredPoints !== null };
  });
}
