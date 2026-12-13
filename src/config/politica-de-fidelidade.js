// Parâmetros compartilhados pelos cálculos. Object.freeze impede alterações diretas neste objeto.
export const loyaltyPolicy = Object.freeze({
// Cada 200 centavos (R$ 2) completos correspondem a um ponto, após o arredondamento da compra.
  earningUnitCents: 200,
// O retorno usa pontos-base: 500 de 10000 representam 5% em valor de produtos.
  returnBasisPoints: 500,
// Os pontos exigidos no resgate são arredondados para cima em múltiplos de 5.
  pointsStep: 5,
});

