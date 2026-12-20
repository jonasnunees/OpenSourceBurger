/** @file Consulta as definições comerciais ativas sem recorrer aos preços de demonstração. */
import { solicitarAuth } from "./sessao.js";

/**
 * @param {unknown} valor Campo recebido da API.
 * @returns {boolean} Se há texto útil.
 */
function texto(valor) {
  return typeof valor === "string" && valor.trim().length > 0;
}

/**
 * @param {Object} premio Definição pública, ainda sem preço calculado.
 * @returns {boolean} Se os vínculos permitem consultar o catálogo.
 */
function definicaoValida(premio) {
  const ids = premio?.productIds;
  return (
    texto(premio?.id) &&
    /^[a-zA-Z0-9_-]+$/.test(premio.id) &&
    texto(premio.name) &&
    Number.isSafeInteger(premio.quantity) &&
    premio.quantity > 0 &&
    Array.isArray(ids) &&
    ids.length > 0 &&
    ids.every(texto) &&
    new Set(ids).size === ids.length &&
    (premio.optionId == null || texto(premio.optionId)) &&
    (premio.demoPrice === undefined || premio.demoPrice === false)
  );
}

/**
 * @returns {Promise<Object[]>} Lista oficial, inclusive quando vazia.
 * @throws {Error} Se o serviço falhar ou devolver prêmios inconsistentes.
 */
export async function carregarPremios() {
  const resposta = await fetch("/api/premios", {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!resposta.ok) throw new Error("Prêmios indisponíveis");
  const dados = (await resposta.json())?.dados;
  // IDs repetidos tornariam ambígua a escolha enviada à finalização.
  if (
    !Array.isArray(dados) ||
    !dados.every(definicaoValida) ||
    new Set(dados.map((premio) => premio.id)).size !== dados.length
  ) {
    throw new Error("Prêmios inválidos");
  }
  return dados;
}

/**
 * @returns {Promise<bigint>} Saldo confirmado, sem perda de precisão nem conversão de falha em zero.
 * @throws {Error} Se a consulta falhar ou o saldo recebido for inválido.
 */
export async function consultarSaldo() {
  const { resultado } = await solicitarAuth("pontos");
  const saldo = resultado?.saldo;
  if (typeof saldo !== "string" || !/^\d+$/.test(saldo))
    throw new Error("Resposta de saldo inválida.");
  return BigInt(saldo);
}
