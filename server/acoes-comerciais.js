/** @module server/acoes-comerciais
 * Pedidos, benefícios e administração.
 */
import { falhar } from "./http-auth.js";
import { exigirSessao } from "./sessao.js";
import { consultarPontos } from "./fidelidade.js";
import { cotarCupomCarrinho, operarCupons } from "./cupons.js";
import { processarAdministracao } from "./administracao.js";
import { processarPedido, operarPedidoBanco } from "./pedidos.js";

/** Consulta o saldo da conta autenticada.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarPontos({ executar, consumir, dependencias }) {
  const usuario = await exigirSessao(executar);
  await consumir("pontos-usuario", usuario.id, { limite: 120, segundos: 900 });
  return { resultado: await (dependencias.pontos ?? consultarPontos)(usuario) };
}
/** Separa a cotação do carrinho das demais operações de cupom.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarCupons({ corpo, ip, executar, consumir, dependencias }) {
  const usuario = await exigirSessao(executar);
  await consumir("cupons-ip", ip, { limite: 120, segundos: 900 });
  await consumir("cupons-usuario", usuario.id, { limite: 120, segundos: 900 });
  if (["aplicar-carrinho", "validar-carrinho"].includes(corpo?.acao)) {
    return { resultado: await cotarCupomCarrinho(usuario, corpo, dependencias) };
  }
  return { resultado: await (dependencias.cupons ?? operarCupons)(usuario, corpo) };
}
/** Encaminha a identidade confirmada para a autorização administrativa.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarAdministracao({ corpo, ip, executar, consumir, dependencias }) {
  const usuario = await exigirSessao(executar);
  await consumir("administracao-ip", ip, { limite: 300, segundos: 900 });
  await consumir("administracao-usuario", usuario.id, { limite: 300, segundos: 900 });
  return {
    resultado: await processarAdministracao(usuario, corpo, dependencias.administracaoBanco),
    expiraEm: usuario.expiraEm,
  };
}
/** Consulta o histórico restrito ao titular.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarPedidos({ executar, consumir, dependencias }) {
  const usuario = await exigirSessao(executar);
  await consumir("pedidos-usuario", usuario.id, { limite: 120, segundos: 900 });
  return { pedidos: await (dependencias.pedidoBanco ?? operarPedidoBanco)("historico", usuario) };
}
const mensagens = {
  REWARD_INVALID: "Prêmio inválido ou incompatível com cupom.",
  REWARD_UNAVAILABLE: "Prêmio indisponível. Revise novamente.",
  REWARD_CHANGED: "O custo do prêmio mudou. Revise e confirme novamente.",
  REWARD_BALANCE: "Saldo insuficiente para resgatar este prêmio.",
  COUPON_USED: "Este cupom já foi utilizado.",
  COUPON_EXPIRED: "Este cupom expirou.",
  COUPON_LIMIT: "O limite da campanha foi atingido.",
  COUPON_MINIMUM: "O pedido não atende ao mínimo do cupom.",
  COUPON_CHANGED: "O cupom mudou. Revise novamente.",
  STORE_CLOSED: "A loja está fechada. Consulte o catálogo e volte no horário de atendimento.",
  CATALOG_CHANGED: "O catálogo mudou. Revise novamente.",
  REQUEST_CHANGED: "Esta tentativa já representa outro conteúdo. Consulte o pedido registrado.",
  ORDER_NOT_FOUND: "Pedido indisponível para este acesso.",

  DELIVERY_CHANGED: "A área de entrega ou a taxa mudou. Revise e confirme novamente.",
  PROMOTION_CHANGED: "As condições da promoção mudaram. Revise a modalidade e confirme novamente.",
  COUPON_SUSPENDED: "Esta campanha está suspensa. Remova o cupom e revise o pedido.",
};
/** Valida a identificação e traduz conflitos comerciais do pedido.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarFinalizar({
  corpo,
  config,
  ip,
  executar,
  consumir,
  dependencias,
  consultarPerfil,
}) {
  await consumir("pedido-ip", ip, { limite: 120, segundos: 900 });
  // A opção visitante é explícita. Uma sessão vencida nunca é convertida silenciosamente.
  const usuario = corpo.identificacao === "conta" ? await exigirSessao(executar) : null;
  if (!["conta", "visitante"].includes(corpo.identificacao))
    falhar(400, "Escolha como se identificar.");
  if (usuario && corpo.acao !== "consultar") {
    const perfil = await consultarPerfil(usuario);
    if (!perfil || !/^\d{10,11}$/.test(perfil.telefone ?? ""))
      falhar(400, "Complete seu WhatsApp em Meus dados antes de finalizar o pedido pela conta.");
  }
  try {
    return await (dependencias.processarPedido ?? processarPedido)(corpo, usuario, config);
  } catch (erro) {
    const codigo = Object.keys(mensagens).find((c) => erro.message?.includes(c));
    if (codigo) falhar(codigo === "ORDER_NOT_FOUND" ? 404 : 409, mensagens[codigo]);
    if (erro.status) falhar(erro.status, erro.message);
    throw erro;
  }
}
