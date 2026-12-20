/** @module server/atendimento
 * Consulta pública em transação somente leitura.
 */
import { obterBanco } from "./banco.js";
import { validarAtendimento } from "../src/scripts/regras-atendimento.js";
// A resposta contém apenas horários e situação pública, sem dados da equipe.
const prazoConsultaMs = 10000;
/** Consulta os horários e a situação da loja.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function consultarAtendimento() {
  const sql = await obterBanco();
  const [linhas] = await sql.transaction([sql`SELECT osb.service_state_web() AS dados`], {
    readOnly: true,
    fetchOptions: { signal: AbortSignal.timeout(prazoConsultaMs) },
  });
  const dados = linhas[0]?.dados;
  validarAtendimento(dados);
  if (typeof dados.aberta !== "boolean") throw new Error("Atendimento indisponível");
  return dados;
}
