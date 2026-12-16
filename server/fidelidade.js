import { obterBanco } from './banco.js';
import { ErroSessao } from './sessao.js';

// A identidade vem exclusivamente da sessão confirmada pelo provedor.
export async function consultarPontos(usuario) {
  if (!usuario?.confirmado) throw new ErroSessao(401, 'Entre com uma conta confirmada para consultar pontos.');
  const sql = await obterBanco();
  const [, linhas] = await sql.transaction([
    sql`SELECT set_config('osb.user_id', ${usuario.id}, true)`,
    sql`SELECT osb.web_loyalty_balance() AS resultado`,
  ], { readOnly: true, fetchOptions: { signal: AbortSignal.timeout(15000) } });
  return linhas[0].resultado;
}
