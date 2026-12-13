import { obterUrlBanco } from "./ambiente.js";

// Cria o cliente somente no servidor. Cada operação recebe seu próprio prazo,
// evitando reutilizar um sinal de cancelamento que já expirou.
export async function obterBanco() {
  const url = obterUrlBanco();
  // Carrega o driver quando a conexão é solicitada. As páginas estáticas
  // continuam acessíveis mesmo antes de configurar o ambiente do backend.
  const { neon } = await import("@neondatabase/serverless");
  return neon(url);
}

// Confere acesso real ao catálogo em uma transação somente de leitura.
// Não consulta clientes, pedidos, senhas ou sessões e não altera o banco.
export async function verificarBanco() {
  const sql = await obterBanco();
  const [identidade, produtos] = await sql.transaction([
    sql`SELECT current_user AS papel, current_database() AS banco`,
    sql`SELECT count(*)::integer AS quantidade FROM osb.products`,
  ], {
    readOnly: true,
    fetchOptions: { signal: AbortSignal.timeout(10000) },
  });
  return { ...identidade[0], produtos: produtos[0].quantidade };
}
