import { obterBanco } from './banco.js';
import { validarOperacaoAdmin } from '../src/scripts/regras-administracao.js';
import { ErroSessao } from './sessao.js';

// A identidade é fornecida somente após consulta ao provedor. A função SQL
// relê a permissão e executa a operação na mesma transação, sem acesso direto.
export async function operarAdministracaoBanco(usuario, corpo) {
  const sql = await obterBanco();
  // Preços usam uma função restrita própria; demais operações preservam o contrato existente.
  const funcao = ['produtos','preco'].includes(corpo.acao) ? 'precos' : 'administracao';
  const [, linhas] = await sql.transaction([
    sql`SELECT set_config('osb.user_id', ${usuario.id}, true)`,
    ['premios','salvar_premio'].includes(corpo.acao)
      ? sql`SELECT osb.admin_rewards_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`
      : corpo.acao==='suspender_cupom'
      ? sql`SELECT osb.web_coupon('suspender', ${JSON.stringify({...corpo,acao:'suspender'})}::jsonb) AS resultado`
      : ['promocoes','salvar_promocao'].includes(corpo.acao)
      ? sql`SELECT osb.admin_promotions_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`
      : ['cadastro_produtos','salvar_produto'].includes(corpo.acao)
      ? sql`SELECT osb.admin_products_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`
      : ['opcoes','salvar_opcoes'].includes(corpo.acao)
      ? sql`SELECT osb.admin_options_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`
      : ['areas_entrega','salvar_area'].includes(corpo.acao)
      ? sql`SELECT osb.admin_delivery_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`
      : ['atendimento','salvar_atendimento'].includes(corpo.acao)
      ? sql`SELECT osb.admin_service_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`
      : funcao === 'precos'
      ? sql`SELECT osb.admin_prices_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`
      : sql`SELECT osb.admin_web(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`,
  ], { fetchOptions: { signal: AbortSignal.timeout(15000) } });
  return linhas[0].resultado;
}
export async function processarAdministracao(usuario, corpo, banco = operarAdministracaoBanco) {
  if (!usuario?.confirmado) throw new ErroSessao(401, 'Entre com uma conta confirmada da equipe.');
  try { validarOperacaoAdmin(corpo); }
  catch { throw new ErroSessao(400, 'Confira os dados da operação.'); }
  try { return await banco(usuario, corpo); }
  catch (erro) {
    const mensagens = {
      PRODUCT_ARCHIVED: [409, 'Produto arquivado. Restaure o cadastro antes de reativar as vendas.'],
      DUPLICATE_AREA: [409, 'Este bairro já está cadastrado nesta cidade e UF. Edite a área existente.'],
      FORBIDDEN: [403, 'Sua conta não tem permissão para esta operação.'],
      NOT_FOUND: [404, 'Registro não encontrado.'],
      STALE_RECORD: [409, 'O registro mudou. Atualize os dados e revise a alteração.'],
      INVALID_TRANSITION: [409, 'Esta mudança de situação não é permitida para o pedido.'],
      REQUEST_CHANGED: [409, 'Esta tentativa já foi usada em outra operação. Atualize os dados.'],
      INVALID_STAFF: [400, 'Use uma conta confirmada. Você não pode alterar seu próprio acesso nem remover o último administrador.'],
      INVALID_REQUEST: [400, 'Confira os dados da operação.'],
    };
    const codigo = Object.keys(mensagens).find(c => erro.message?.includes(c));
    if (codigo) throw new ErroSessao(...mensagens[codigo]);
    throw erro;
  }
}
