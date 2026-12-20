/** @module api/auth
 * Adapta a reescrita da Vercel à rota interna.
 */
// A Vercel usa uma função simples e uma reescrita explícita, sem catch-all.
import handler from "../server/cadastro.js";
/** Rejeita divergências entre o caminho e a ação reescrita.
 * @param {object} req Requisição recebida.
 * @param {object} res Resposta HTTP.
 * @returns {Promise<void>}
 * @throws {TypeError}
 */
export default function auth(req, res) {
  const url = new URL(req.url, "http://localhost");
  const caminho = url.pathname.startsWith("/api/auth/") ? url.pathname.slice(10) : "";
  const valores = url.searchParams.getAll("acao");
  const parametro = req.query?.acao;
  const acao =
    caminho || (valores.length === 1 ? valores[0] : typeof parametro === "string" ? parametro : "");
  // Remover somente o parâmetro interno da reescrita, quando não há divergência.
  const coerente =
    valores.length <= 1 &&
    (!valores.length || valores[0] === acao) &&
    (parametro === undefined || parametro === acao);
  if (coerente) url.searchParams.delete("acao");
  req.url =
    coerente && /^[a-z-]+$/.test(acao)
      ? "/api/auth/" + acao + url.search
      : "/api/auth/indisponivel";
  return handler(req, res);
}
