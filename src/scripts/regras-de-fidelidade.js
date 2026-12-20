/** @file Pesquisa e cálculos do programa de fidelidade. */
import { normalizeSearch } from "./normalizacao.js";
import { loyaltyPolicy } from "../config/politica-de-fidelidade.js";
import { CENTAVOS_POR_REAL, PONTOS_BASE_INTEGRAL } from "../config/limites-comerciais.js";

const LIMIAR_ARREDONDAMENTO = 50;

/**
 * @param {number} amountCents Valor em centavos inteiros.
 * @throws {RangeError} Valor negativo ou não inteiro.
 * @returns {number} Pontos acumulados.
 */
export function calculateLoyaltyPoints(amountCents) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    throw new RangeError("Informe um valor não negativo em centavos inteiros.");
  }
  // Separa reais e centavos: só arredonda para cima acima de 50 centavos; descarta frações de ponto no resultado.
  const wholeReais = Math.floor(amountCents / CENTAVOS_POR_REAL);
  const roundedReais =
    wholeReais + (amountCents % CENTAVOS_POR_REAL > LIMIAR_ARREDONDAMENTO ? 1 : 0);
  return Math.floor((roundedReais * CENTAVOS_POR_REAL) / loyaltyPolicy.earningUnitCents);
}

/**
 * @param {Object[]} rewards Prêmios disponíveis para pesquisa.
 * @param {string} query Termo de pesquisa.
 * @returns {Object[]} Prêmios encontrados pelo nome.
 */
export function filterRewards(rewards, query) {
  const term = normalizeSearch(query);
  return rewards.filter(({ name }) => normalizeSearch(name).includes(term));
}

/**
 * @param {number} priceCents Preço em centavos.
 * @throws {RangeError} Política inválida.
 * @param {Object} [policy] Regras de pontuação.
 * @returns {number|null} Custo em pontos ou null para preço inválido.
 */
export function calculateRewardPoints(priceCents, policy = loyaltyPolicy) {
  // Valida os parâmetros antes da conta: todos devem ser inteiros positivos e o retorno não pode superar 100%.
  const { earningUnitCents, returnBasisPoints, pointsStep } = policy;
  if (
    ![earningUnitCents, returnBasisPoints, pointsStep].every(
      (value) => Number.isSafeInteger(value) && value > 0,
    ) ||
    returnBasisPoints > PONTOS_BASE_INTEGRAL
  ) {
    throw new RangeError("Configuração de fidelidade inválida.");
  }
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) return null;
  // BigInt trabalha com inteiros exatos. 10000 pontos-base equivalem a 100%; 500 equivalem a 5%.
  // Divide o preço pela proporção de retorno e pelo valor de acúmulo de um ponto.
  // Somar divisor menos 1 antes da divisão inteira arredonda para cima; pointsStep forma lotes de pontos.
  const numerator = BigInt(priceCents) * BigInt(PONTOS_BASE_INTEGRAL);
  const denominator = BigInt(earningUnitCents) * BigInt(returnBasisPoints) * BigInt(pointsStep);
  const points = ((numerator + denominator - 1n) / denominator) * BigInt(pointsStep);
  return points <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(points) : null;
}

/**
 * @param {Object[]} definitions Definições de prêmios.
 * @param {Object[]} products Produtos do catálogo.
 * @param {Object} [policy] Regras de pontuação.
 * @throws {RangeError} Política inválida.
 * @returns {Object[]} Prêmios com custo e disponibilidade atualizados.
 */
export function priceRewards(definitions, products, policy = loyaltyPolicy) {
  // Map cria uma consulta por identificador para localizar cada produto sem percorrer o catálogo inteiro.
  const byId = new Map(products.map((product) => [product.id, product]));
  return definitions.map((reward) => {
    let unitPrice = reward.referencePriceCents;
    if (reward.productIds?.length) {
      const prices = reward.productIds.map((id) => {
        const product = byId.get(id);
        if (!product || product.available === false) return null;
        // Sem opção específica, usa o preço do produto; com optionId, procura o preço da escolha indicada.
        if (!reward.optionId) return product.price;
        return product.optionGroups
          ?.flatMap((group) => group.options)
          .find((option) => option.id === reward.optionId && option.available !== false)?.price;
      });
      // Usa o maior preço entre variantes elegíveis para manter o retorno no limite.
      unitPrice = prices.every((price) => Number.isSafeInteger(price) && price > 0)
        ? Math.max(...prices)
        : null;
    }
    // Multiplica o preço unitário pela quantidade do prêmio. Dados inválidos mantêm o resgate indisponível.
    const priceCents =
      Number.isSafeInteger(unitPrice) &&
      unitPrice > 0 &&
      Number.isSafeInteger(reward.quantity) &&
      reward.quantity > 0
        ? unitPrice * reward.quantity
        : null;
    const requiredPoints = calculateRewardPoints(priceCents, policy);
    return { ...reward, requiredPoints, available: requiredPoints !== null };
  });
}

/**
 * O preço calculado sozinho não autoriza resgate de uma referência fictícia.
 * @param {Object} premio Definição com custo calculado pelo catálogo atual.
 * @returns {boolean} Se há vínculo comercial e custo utilizável.
 */
export function premioDisponivel(premio) {
  return (
    premio?.available === true &&
    !premio.demoPrice &&
    !!premio.productIds?.length &&
    Number.isSafeInteger(premio.requiredPoints) &&
    premio.requiredPoints > 0
  );
}
