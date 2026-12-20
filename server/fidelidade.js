/** @file Consulta o saldo de fidelidade no contexto da sessão. */
import { obterBanco } from './banco.js';
import { ErroSessao } from './sessao.js';

// A identidade vem exclusivamente da sessão confirmada pelo provedor.
/**
 * Restringe a leitura a contas confirmadas.
 * @param {Object} usuario Identidade confirmada pelo provedor.
 * @returns {Promise<Object>} Resultado da consulta de saldo.
 * @throws {Error} Se a conta não estiver confirmada ou a consulta falhar.
 */
export async function consultarPontos(usuario) {
  if (!usuario?.confirmado) throw new ErroSessao(401, 'Entre com uma conta confirmada para consultar pontos.');
  const sql = await obterBanco();
  const [, linhas] = await sql.transaction([
    sql`SELECT set_config('osb.user_id', ${usuario.id}, true)`,
    sql`SELECT osb.web_loyalty_balance() AS resultado`,
  ], { readOnly: true, fetchOptions: { signal: AbortSignal.timeout(15000) } });
  return linhas[0].resultado;
}
