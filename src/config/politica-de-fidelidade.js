/** @file Política de acúmulo e custo dos resgates. */
const CENTAVOS_POR_PONTO = 200;
const RETORNO_PONTOS_BASE = 500; // 5% do valor em produtos.
const MULTIPLO_RESGATE = 5;

// A compra é arredondada antes do acúmulo. O custo sobe até o próximo múltiplo.
export const loyaltyPolicy = Object.freeze({
  earningUnitCents: CENTAVOS_POR_PONTO,
  returnBasisPoints: RETORNO_PONTOS_BASE,
  pointsStep: MULTIPLO_RESGATE,
});
