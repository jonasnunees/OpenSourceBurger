import { verificarBanco } from "../server/banco.js";

// A rota pública informa apenas disponibilidade. Detalhes da conexão ficam
// restritos à verificação pelo terminal; nenhum erro do driver é devolvido.
export function criarVerificador(verificar = verificarBanco) {
  return async function verificarConexao(requisicao, resposta) {
    resposta.setHeader("Cache-Control", "no-store");
    resposta.setHeader("Content-Type", "application/json; charset=utf-8");
    resposta.setHeader("X-Content-Type-Options", "nosniff");
    if (requisicao.method !== "GET") {
      resposta.setHeader("Allow", "GET");
      resposta.statusCode = 405;
      resposta.end(JSON.stringify({ erro: "Método não permitido." }));
      return;
    }
    try {
      await verificar();
      resposta.statusCode = 200;
      resposta.end(JSON.stringify({ dados: { conectado: true } }));
    } catch {
      resposta.statusCode = 503;
      resposta.end(JSON.stringify({ erro: "Conexão com o banco indisponível." }));
    }
  };
}

export default criarVerificador();
