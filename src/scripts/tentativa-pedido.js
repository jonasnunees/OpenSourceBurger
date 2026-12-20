/** @file Conserva o acesso privado da aba e recupera registros de resultado incerto. */
import { solicitarAuth } from "./sessao.js";
import { carregarProdutos } from "./catalogo-remoto.js";
import { retirarRegistrados } from "./selecao-pedido.js";
const chaveLocal = "osb:tentativa-pedido:v1";

/**
 * A chave permanece a mesma após uma consulta sem resultado, pois o envio pode estar em trânsito.
 * @param {string} identificacao Tipo de cliente da primeira revisão.
 * @returns {Object} Acesso exclusivo da tentativa.
 */
export function criarTentativa(identificacao) {
  const segredo = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  return { chave: crypto.randomUUID(), segredo, identificacao, limpo: false };
}
// Só guardamos a capacidade aleatória de consultar esta tentativa. Nome, endereço e
// comprovante permanecem na memória; o segredo nunca entra em URL ou mensagem.
/**
 * Guarda a identificação necessária para retomar o envio.
 * @param {Object} tentativa Acesso e marcadores de limpeza.
 * @returns {boolean} Se foi possível gravar.
 */
export function guardarTentativa(tentativa) {
  try {
    sessionStorage.setItem(chaveLocal, JSON.stringify(tentativa));
    return true;
  } catch {
    return false;
  }
}
/**
 * Descarta tentativas incompletas ou inválidas.
 * @returns {?Object} Tentativa recuperável.
 */
export function lerTentativa() {
  try {
    const t = JSON.parse(sessionStorage.getItem(chaveLocal));
    if (
      typeof t?.chave !== "string" ||
      !/^[a-f0-9-]{36}$/.test(t.chave) ||
      typeof t.segredo !== "string" ||
      !/^[a-f0-9]{64}$/.test(t.segredo) ||
      !["conta", "visitante"].includes(t.identificacao)
    )
      return null;
    // Uma versão antiga pode ter outros campos. Nunca os repasse à API.
    const { chave, segredo, identificacao } = t;
    return {
      chave,
      segredo,
      identificacao,
      limpo: t.limpo === true,
      limpezaIniciada: t.limpezaIniciada === true,
    };
  } catch {
    return null;
  }
}

/** @returns {void} Encerra o acesso somente ao voltar explicitamente ao início. */
export function encerrarTentativa() {
  sessionStorage.removeItem(chaveLocal);
}
/**
 * Recuperar um resultado nunca dispara outro registro nem abre a conversa.
 * @param {Object} tentativa Identificação original e acesso privado.
 * @returns {Promise<Object>} Resultado da consulta autorizada.
 */
export function consultarTentativa({ chave, segredo, identificacao }) {
  return solicitarAuth("finalizar", { acao: "consultar", chave, segredo, identificacao });
}
/**
 * @param {Object} tentativa Acesso já persistido.
 * @param {Object} conferencia Entrada e assinatura exibidas na revisão.
 * @returns {Promise<Object>} Registro ou repetição idempotente confirmada pelo servidor.
 */
export function registrarTentativa(tentativa, { entrada, revisao }) {
  return solicitarAuth("finalizar", { acao: "registrar", ...tentativa, entrada, revisao });
}
// O carrinho pode ter recebido itens em outra página. Retira apenas as quantidades
// comprovadamente enviadas; uma falha de catálogo ou armazenamento preserva a seleção.
/**
 * Remove apenas os itens enviados após a confirmação.
 * @param {Object} pedido Pedido registrado.
 * @param {Object} tentativa Acesso do pedido confirmado.
 * @param {Function} vigente Verifica a visita antes de gravar.
 * @returns {Promise<string>} Orientação para a conferência do carrinho.
 */
export async function limparEnviados(pedido, tentativa, vigente) {
  const sucesso = "Os itens registrados foram retirados do carrinho.";
  if (tentativa.limpo) return sucesso;
  if (tentativa.limpezaIniciada)
    return "Confira o carrinho antes de outro pedido. A atualização anterior pode ter sido interrompida.";
  try {
    await carregarProdutos();
    if (!vigente()) return "";
    // A gravação anterior à subtração impede que uma interrupção desconte a mesma quantidade duas vezes.
    tentativa.limpezaIniciada = true;
    if (!guardarTentativa(tentativa)) throw new Error();
    retirarRegistrados(pedido.dados.itens);
    tentativa.limpo = true;
    guardarTentativa(tentativa);
    return sucesso;
  } catch {
    return "O pedido está registrado, mas não foi possível atualizar o carrinho. Confira-o antes de fazer outro pedido.";
  }
}
