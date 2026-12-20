/** @module api/premios
 * Consulta pública de prêmios.
 */
import { consultarPremios } from "../server/premios.js";
import { criarConsultaPublica } from "../server/http-publico.js";
/** Mantém o contrato público com consulta substituível em testes.
 * @param {Function} [consultar] Consulta do servidor.
 * @returns {Function}
 */
export function criarRotaPremios(consultar = consultarPremios) {
  /** Envolve o resultado no campo esperado pelo cliente.
   * @returns {Promise<object>}
   * @throws {Error}
   */
  async function obterDados() {
    return { dados: await consultar() };
  }
  return criarConsultaPublica({
    consultar: obterDados,
    indisponibilidade: "Não foi possível consultar os prêmios.",
  });
}
export default criarRotaPremios();
