/** @module server/http-publico
 * Transporte das consultas públicas sem exposição de falhas internas.
 */
/** Compartilha GET e falhas, mantendo o formato próprio de cada rota.
 * @param {object} opcoes Consulta, mensagens e registro opcional de indisponibilidade.
 * @returns {Function}
 */
export function criarConsultaPublica({
  consultar,
  indisponibilidade,
  metodoInvalido = {},
  registrarFalha,
}) {
  /** Limita a resposta de erro à mensagem definida pela rota.
   * @param {object} req Requisição recebida.
   * @param {object} res Resposta HTTP.
   * @returns {Promise<void>}
   */

  return async function consultarRecurso(req, res) {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      res.statusCode = 405;
      res.end(JSON.stringify(metodoInvalido));
      return;
    }
    const inicio = Date.now();
    try {
      res.statusCode = 200;
      res.end(JSON.stringify(await consultar()));
    } catch {
      // Nunca enviar ao registro a exceção do driver ou os parâmetros da consulta.
      registrarFalha?.(Date.now() - inicio);
      res.statusCode = 503;
      res.end(JSON.stringify({ erro: indisponibilidade }));
    }
  };
}
