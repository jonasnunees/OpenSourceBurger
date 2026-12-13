import { listarProdutos } from "../server/banco.js";

// Fornece somente o catálogo; não aceita SQL, credenciais ou filtros do cliente.
// O parâmetro permite testar falhas sem consultar nem alterar o banco real.
export function criarRotaProdutos(listar = listarProdutos) {
  return async function produtos(requisicao, resposta) {
    resposta.setHeader("Content-Type", "application/json; charset=utf-8");
    resposta.setHeader("Cache-Control", "no-store");
    resposta.setHeader("X-Content-Type-Options", "nosniff");
    if (requisicao.method !== "GET") {
      resposta.setHeader("Allow", "GET");
      resposta.statusCode = 405;
      resposta.end(JSON.stringify({ erro: "Método não permitido." }));
      return;
    }
    try {
      resposta.statusCode = 200;
      const dados = await listar();
      resposta.end(JSON.stringify({ dados }));
    } catch {
      resposta.statusCode = 503;
      resposta.end(JSON.stringify({ erro: "Não foi possível carregar os produtos. Tente novamente." }));
    }
  };
}

export default criarRotaProdutos();
