/** @module server/administracao
 * Operações restritas da equipe.
 */
import { obterBanco } from "./banco.js";
import { validarOperacaoAdmin } from "../src/scripts/regras-administracao.js";
import { ErroSessao } from "./sessao.js";

/** Seleciona uma consulta fixa sem interpolar nomes recebidos do cliente.
 * @param {Function} sql Cliente transacional.
 * @param {object} corpo Operação validada.
 * @returns {object}
 * @throws {Error}
 */
function consultaAdministrativa(sql, corpo) {
  if (["premios", "salvar_premio"].includes(corpo.acao))
    return sql`SELECT osb.admin_rewards_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`;
  if (corpo.acao === "suspender_cupom")
    return sql`SELECT osb.web_coupon('suspender', ${JSON.stringify({...corpo,acao:'suspender'})}::jsonb) AS resultado`;
  if (["promocoes", "salvar_promocao"].includes(corpo.acao))
    return sql`SELECT osb.admin_promotions_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`;
  if (["cadastro_produtos", "salvar_produto"].includes(corpo.acao))
    return sql`SELECT osb.admin_products_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`;
  if (["opcoes", "salvar_opcoes"].includes(corpo.acao))
    return sql`SELECT osb.admin_options_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`;
  if (["areas_entrega", "salvar_area"].includes(corpo.acao))
    return sql`SELECT osb.admin_delivery_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`;
  if (["atendimento", "salvar_atendimento"].includes(corpo.acao))
    return sql`SELECT osb.admin_service_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`;
  if (["produtos", "preco"].includes(corpo.acao))
    return sql`SELECT osb.admin_prices_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`;
  return sql`SELECT osb.admin_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`;
}
// A identidade é fornecida somente após consulta ao provedor. A função SQL
// relê a permissão e executa a operação na mesma transação, sem acesso direto.
/** Vincula a identidade à transação autorizada pelo banco.
 * @param {object} usuario Identidade confirmada.
 * @param {object} corpo Operação administrativa.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function operarAdministracaoBanco(usuario, corpo) {
  const sql = await obterBanco();
  const [, linhas] = await sql.transaction(
    [
      sql`SELECT set_config('osb.user_id', ${usuario.id}, true)`,
      consultaAdministrativa(sql, corpo),
    ],
    { fetchOptions: { signal: AbortSignal.timeout(15000) } },
  );
  return linhas[0].resultado;
}
/** Valida a operação e traduz recusas conhecidas.
 * @param {object} usuario Identidade confirmada.
 * @param {object} corpo Operação administrativa.
 * @param {Function} [banco] Adaptador transacional.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function processarAdministracao(usuario, corpo, banco = operarAdministracaoBanco) {
  if (!usuario?.confirmado) throw new ErroSessao(401, "Entre com uma conta confirmada da equipe.");
  try {
    validarOperacaoAdmin(corpo);
  } catch {
    throw new ErroSessao(400, "Confira os dados da operação.");
  }
  try {
    return await banco(usuario, corpo);
  } catch (erro) {
    const mensagens = {
      PRODUCT_ARCHIVED: [
        409,
        "Produto arquivado. Restaure o cadastro antes de reativar as vendas.",
      ],
      DUPLICATE_AREA: [
        409,
        "Este bairro já está cadastrado nesta cidade e UF. Edite a área existente.",
      ],
      FORBIDDEN: [403, "Sua conta não tem permissão para esta operação."],
      NOT_FOUND: [404, "Registro não encontrado."],
      STALE_RECORD: [409, "O registro mudou. Atualize os dados e revise a alteração."],
      INVALID_TRANSITION: [409, "Esta mudança de situação não é permitida para o pedido."],
      REQUEST_CHANGED: [409, "Esta tentativa já foi usada em outra operação. Atualize os dados."],
      INVALID_STAFF: [
        400,
        "Use uma conta confirmada. Você não pode alterar seu próprio acesso nem remover o último administrador.",
      ],
      INVALID_REQUEST: [400, "Confira os dados da operação."],
    };
    const codigo = Object.keys(mensagens).find((c) => erro.message?.includes(c));
    if (codigo) throw new ErroSessao(...mensagens[codigo]);
    throw erro;
  }
}
