/** @module api/entrega
 * Consulta pública de entrega.
 */
import { consultarAreasEntrega } from "../server/entrega.js";
import { criarConsultaPublica } from "../server/http-publico.js";
/** Mantém o contrato público com consulta substituível em testes.
 * @param {Function} [consultar] Consulta do servidor.
 * @returns {Function}
 */
export function criarRotaEntrega(consultar = consultarAreasEntrega) {
  /** Envolve o resultado no campo esperado pelo cliente.
   * @returns {Promise<object>}
   * @throws {Error}
   */
  async function obterDados() {
    return { dados: await consultar() };
  }
  return criarConsultaPublica({
    consultar: obterDados,
    indisponibilidade: "Não foi possível consultar as áreas de entrega. Tente novamente.",
  });
}
export default criarRotaEntrega();
