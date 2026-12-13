import { listarProdutos } from "../server/banco.js";

// Fornece somente o catálogo; não aceita SQL, credenciais ou filtros do cliente.
// O parâmetro permite testar falhas sem consultar nem alterar o banco real.
export function criarRotaProdutos(listar = listarProdutos, registrar = (evento) => console.error(JSON.stringify(evento))) {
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
    const inicio = Date.now();
    try {
      resposta.statusCode = 200;
      const dados = await listar();
      resposta.end(JSON.stringify({ dados }));
    } catch {
      // Registra apenas o evento e a duração. Nunca inclui URL, SQL ou erro do driver.
      registrar({ evento: "catalogo_indisponivel", duracaoMs: Date.now() - inicio });
      resposta.statusCode = 503;
      resposta.end(JSON.stringify({ erro: "Não foi possível carregar os produtos. Tente novamente." }));
    }
  };
}

export default criarRotaProdutos();
