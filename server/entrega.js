/** @module server/entrega
 * Consulta pública em transação somente leitura.
 */
import { obterBanco } from "./banco.js";
import { validarArea } from "../src/scripts/regras-entrega.js";
const prazoConsultaMs = 10000;
/** Consulta as áreas de entrega.
 * @returns {Promise<object[]>}
 * @throws {Error}
 */
export async function consultarAreasEntrega() {
  const sql = await obterBanco();
  const [linhas] = await sql.transaction([sql`SELECT osb.delivery_areas_web() AS dados`], {
    readOnly: true,
    fetchOptions: { signal: AbortSignal.timeout(prazoConsultaMs) },
  });
  const areas = linhas[0]?.dados;
  if (!Array.isArray(areas)) throw new Error("Entrega indisponível");
  areas.forEach(validarArea);
  return areas;
}
