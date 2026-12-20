/** @module api/produtos
 * Consulta pública de produtos.
 */
import { listarProdutos } from "../server/banco.js";
import { criarConsultaPublica } from "../server/http-publico.js";
/** Mantém o contrato público com consulta substituível em testes.
 * @param {Function} [listar] Consulta do servidor.
 * @param {Function} [registrar] Registro de eventos.
 * @returns {Function}
 */
export function criarRotaProdutos(
  listar = listarProdutos,
  registrar = (evento) => console.error(JSON.stringify(evento)),
) {
  /** Envolve o resultado no campo esperado pelo cliente.
   * @returns {Promise<object>}
   * @throws {Error}
   */
  async function obterDados() {
    return { dados: await listar() };
  }
  return criarConsultaPublica({
    consultar: obterDados,
    indisponibilidade: "Não foi possível carregar os produtos. Tente novamente.",
    metodoInvalido: { erro: "Método não permitido." },
    /**
     * Restringe o diagnóstico à duração e ao tipo de falha.
     * @param {number} duracaoMs Tempo da consulta em milissegundos.
     * @returns {void} Encaminha o evento ao registro.
     */
    registrarFalha: (duracaoMs) => registrar({ evento: "catalogo_indisponivel", duracaoMs }),
  });
}
export default criarRotaProdutos();
