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

// Retorna somente dados comerciais públicos. A ordenação segue o cadastro;
// itens indisponíveis não voltam para a seleção por meio de preços locais.
export async function listarProdutos() {
  const sql = await obterBanco();
  const [produtos] = await sql.transaction([sql`SELECT p.id, p.category_id AS "categoryId", p.name, p.description,
    p.image_url AS "imageUrl", p.price_cents AS price, p.option_groups AS "optionGroups",
    p.starting_price AS "startingPrice", p.customizable, p.available,
    CASE WHEN p.category_id='promotions' THEN coalesce((SELECT jsonb_agg(CASE m WHEN 'delivery' THEN 'entrega' ELSE 'retirada' END ORDER BY m) FROM osb.promotion_rules r CROSS JOIN LATERAL unnest(r.allowed_fulfillments) m WHERE r.product_id=p.id),'[]'::jsonb) ELSE NULL END AS modalidades
    FROM osb.products p JOIN osb.categories c ON c.id = p.category_id
    WHERE p.available = true AND p.id <> 'promo_5'
    ORDER BY c.position, p.position, p.id`], {
      readOnly: true,
      fetchOptions: { signal: AbortSignal.timeout(10000) },
    });
  return produtos;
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
