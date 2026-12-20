/** @file Formata valores para exibição em português do Brasil. */

// O locale define os separadores e o espaço não separável entre R$ e o valor.
const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const inteiro = new Intl.NumberFormat("pt-BR");

/**
 * Converte centavos em reais apenas na apresentação. Os cálculos usam inteiros.
 * @param {number} centavos Valor monetário em centavos.
 * @returns {string} Valor em reais com o símbolo da moeda.
 */
export function dinheiro(centavos) {
  return moeda.format(centavos / 100);
}

/**
 * Pontos são unidades inteiras. Passar o saldo diretamente preserva a precisão de BigInt.
 * @param {number|bigint} pontos Custo ou saldo de fidelidade.
 * @returns {string} Número localizado, sem a unidade textual.
 */
export function formatarPontos(pontos) {
  return inteiro.format(pontos);
}
