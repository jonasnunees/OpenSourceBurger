/** @file Coordena a exclusão transacional de uma conta reautenticada. */
import { obterBanco } from './banco.js';
import { ErroSessao } from './sessao.js';

// A identidade é a da sessão e da nova conferência de senha, nunca do corpo.
// A função restrita apaga identidade e cadastro na mesma transação.
/**
 * Distingue conflitos de pedidos e de administração.
 * @param {Object} usuario Identidade confirmada pelo provedor.
 * @returns {Promise<void>} Conclui após confirmação da exclusão.
 * @throws {Error} Se houver impedimento ou faltar confirmação do banco.
 */
export async function excluirConta(usuario) {
  const sql = await obterBanco();
  try {
    const [, linhas] = await sql.transaction([
      sql`SELECT set_config('osb.user_id', ${usuario.id}, true)`,
      sql`SELECT osb.delete_account() AS excluida`,
    ], { fetchOptions: { signal: AbortSignal.timeout(15000) } });
    if (linhas[0]?.excluida !== true) throw new Error('DELETION_NOT_CONFIRMED');
  } catch (erro) {
    if (erro.message?.includes('ACCOUNT_ACTIVE_ORDERS')) throw new ErroSessao(409, 'Você possui pedido em andamento. Aguarde a conclusão ou combine o cancelamento com a loja antes de excluir a conta.');
    if (erro.message?.includes('ACCOUNT_LAST_ADMIN')) throw new ErroSessao(409, 'Transfira a administração para outra conta confirmada antes de excluir sua conta.');
    if (erro.message?.includes('ACCOUNT_NOT_FOUND')) throw new ErroSessao(401, 'Sua conta não está mais disponível. Entre novamente para conferir.');
    throw erro;
  }
}
