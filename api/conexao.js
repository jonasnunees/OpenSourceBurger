/** @module api/conexao
 * Consulta pública de disponibilidade do banco.
 */
import { verificarBanco } from "../server/banco.js";
import { criarConsultaPublica } from "../server/http-publico.js";
/** Mantém o contrato público com consulta substituível em testes.
 * @param {Function} [verificar] Consulta do servidor.
 * @returns {Function}
 */
export function criarVerificador(verificar = verificarBanco) {
  /** Informa somente a disponibilidade.
   * @returns {Promise<object>}
   * @throws {Error}
   */
  async function obterDisponibilidade() {
    await verificar();
    return { dados: { conectado: true } };
  }
  return criarConsultaPublica({
    consultar: obterDisponibilidade,
    indisponibilidade: "Conexão com o banco indisponível.",
    metodoInvalido: { erro: "Método não permitido." },
  });
}
export default criarVerificador();
