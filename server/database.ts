import { neon } from '@neondatabase/serverless';
import { databaseUrl } from './env.ts';

export function getDatabase() {
  return neon(databaseUrl(), { fetchOptions: { signal: AbortSignal.timeout(8000) } });
}

// O contexto expira no fim da transação e não vaza para outra requisição do pool.
export async function readCustomerRows(
  resource: 'profiles' | 'addresses' | 'orders',
  userId: string,
) {
  const sql = getDatabase();
  const query =
    resource === 'profiles'
      ? sql`SELECT id, name, phone, marketing FROM osb.profiles WHERE id = ${userId}`
      : resource === 'addresses'
        ? sql`SELECT id, data FROM osb.addresses WHERE user_id = ${userId} ORDER BY created_at, id LIMIT 100`
        : sql`SELECT id, data FROM osb.orders WHERE user_id = ${userId} ORDER BY created_at DESC, id DESC LIMIT 50`;
  const [, rows] = await sql.transaction(
    [sql`SELECT set_config('osb.user_id', ${userId}, true)`, query],
    { readOnly: true },
  );
  return rows;
}

export async function readProducts() {
  const sql = getDatabase();
  return sql`SELECT id, category_id AS "categoryId", name, description,
    image_url AS "imageUrl", price_cents AS price, available,
    add_ons AS "addOns", option_groups AS "optionGroups"
    FROM osb.products WHERE available = true ORDER BY name, id LIMIT 500`;
}
