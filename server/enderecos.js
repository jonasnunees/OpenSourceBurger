/** @file Isola consultas e alterações de endereços por conta. */
import { obterBanco } from './banco.js';
import { ErroSessao } from './sessao.js';
// Uma trava transacional por conta precede contagem e escrita. Requisições concorrentes
// da mesma conta aguardam a transação, preservando limite e padrão único.
/**
 * Preserva o endereço padrão e o limite de cadastros.
 * @param {Object} usuario Identidade confirmada pelo provedor.
 * @param {string} acao Consulta, gravação ou exclusão.
 * @param {Object} [entrada] Identificador, dados e preferência de entrega.
 * @returns {Promise<Array|boolean>} Lista consultada ou confirmação da escrita.
 * @throws {Error} Se houver conflito, ausência de recurso ou falha no banco.
 */
export async function operarEnderecos(usuario, acao, entrada = {}) {
  const sql = await obterBanco();
  const contexto = sql`SELECT set_config('osb.user_id', ${usuario.id}, true)`;
  if (acao === 'enderecos') {
    const [,linhas] = await sql.transaction([contexto, sql`SELECT id,data,is_primary FROM osb.addresses WHERE user_id=${usuario.id} ORDER BY created_at,id`], {readOnly:true});
    return linhas;
  }
  const id = entrada.id ?? null;
  const [, , resultados] = await sql.transaction([
    contexto,
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${usuario.id}, 0))`,
    sql`SELECT CASE
      WHEN NOT EXISTS(SELECT FROM osb.profiles WHERE id=${usuario.id}) THEN 'perfil'
      WHEN ${id}::uuid IS NOT NULL AND NOT EXISTS(SELECT FROM osb.addresses WHERE id=${id}::uuid AND user_id=${usuario.id}) THEN 'ausente'
      WHEN ${acao} = 'excluir-endereco' AND EXISTS(SELECT FROM osb.addresses WHERE id=${id}::uuid AND user_id=${usuario.id} AND is_primary) THEN 'padrao'
      WHEN ${id}::uuid IS NULL AND (SELECT count(*) FROM osb.addresses WHERE user_id=${usuario.id}) >= 5 THEN 'limite'
      ELSE 'ok' END AS estado`,
    // A condição é repetida no comando de escrita para não executar a função
    // quando o recurso não pertence à conta ou a regra impedir a operação.
    acao === 'excluir-endereco'
      ? sql`SELECT osb.delete_address(${id}::uuid) FROM osb.addresses WHERE id=${id}::uuid AND user_id=${usuario.id} AND NOT is_primary`
      : sql`SELECT osb.save_address(${id}::uuid, ${JSON.stringify(entrada.dados)}::jsonb,
          CASE WHEN EXISTS(SELECT FROM osb.addresses WHERE id=${id}::uuid AND user_id=${usuario.id} AND is_primary) THEN true ELSE ${entrada.padrao} END)
          WHERE EXISTS(SELECT FROM osb.profiles WHERE id=${usuario.id}) AND
          ((${id}::uuid IS NULL AND (SELECT count(*) FROM osb.addresses WHERE user_id=${usuario.id}) < 5)
          OR EXISTS(SELECT FROM osb.addresses WHERE id=${id}::uuid AND user_id=${usuario.id}))`,
  ]);
  const estado = resultados[0].estado;
  if (estado !== 'ok') throw new ErroSessao(['ausente','perfil'].includes(estado)?404:409, {ausente:'Endereço não encontrado na sua conta.',perfil:'Perfil indisponível.',padrao:'Defina outro endereço como padrão antes de excluir este.',limite:'Limite de 5 endereços atingido.'}[estado]);
  return true;
}
