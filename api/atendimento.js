/** @module api/atendimento
 * Consulta pública de atendimento.
 */
import { consultarAtendimento } from "../server/atendimento.js";
import { criarConsultaPublica } from "../server/http-publico.js";
/** Mantém o contrato público com consulta substituível em testes.
 * @param {Function} [consultar] Consulta do servidor.
 * @returns {Function}
 */
export function criarRotaAtendimento(consultar = consultarAtendimento) {
  return criarConsultaPublica({
    consultar: consultar,
    indisponibilidade: "Não foi possível consultar o atendimento. Tente novamente.",
  });
}
export default criarRotaAtendimento();
