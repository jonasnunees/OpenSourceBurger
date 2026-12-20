/** @module server/premios
 * Consulta pública em transação somente leitura.
 */
import { obterBanco } from "./banco.js";
const prazoConsultaMs = 10000;
/** Consulta os prêmios disponíveis.
 * @returns {Promise<object[]>}
 * @throws {Error}
 */
export async function consultarPremios() {
  const sql = await obterBanco();
  const [linhas] = await sql.transaction([sql`SELECT osb.rewards_web() AS dados`], {
    readOnly: true,
    fetchOptions: { signal: AbortSignal.timeout(prazoConsultaMs) },
  });
  if (!Array.isArray(linhas[0]?.dados)) throw new Error("Prêmios indisponíveis");
  return linhas[0].dados;
}
