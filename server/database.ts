/**
 * Reúne as operações de leitura e gravação no banco de dados.
 * As operações de cliente informam sua identidade dentro da transação, o grupo de comandos executados em conjunto.
 */
import { neon } from '@neondatabase/serverless';
import { databaseUrl } from './env.ts';

// Cria o acesso ao banco com limite de oito segundos para as solicitações de rede.
export function getDatabase() {
  return neon(databaseUrl(), { fetchOptions: { signal: AbortSignal.timeout(8000) } });
}

// O contexto expira no fim da transação e não vaza para outra requisição do pool.
export async function readCustomerRows(
  resource: 'profiles' | 'addresses' | 'orders',
  userId: string,
  offset = 0,
) {
  const sql = getDatabase();
  const query =
    resource === 'profiles'
      ? sql`SELECT id, name, phone, marketing FROM osb.profiles WHERE id = ${userId}`
      : resource === 'addresses'
        ? sql`SELECT id, data, is_primary AS "isPrimary" FROM osb.addresses WHERE user_id = ${userId} ORDER BY is_primary DESC, created_at, id LIMIT 100`
        : sql`SELECT o.id, o.code, o.status, o.fulfillment, o.payment, o.address_snapshot AS address, o.data, o.created_at::text AS "createdAt", (SELECT r.rating FROM osb.reviews r WHERE r.order_id=o.id) AS rating FROM osb.orders o WHERE o.user_id = ${userId} ORDER BY o.created_at DESC, o.id DESC LIMIT 50 OFFSET ${offset}`;
  const [, rows] = await sql.transaction(
    [sql`SELECT set_config('osb.user_id', ${userId}, true)`, query],
    { readOnly: true },
  );
  return rows;
}

// Consulta os produtos disponíveis, ordenados por categoria e posição, com limite de 500 resultados.
export async function readProducts() {
  const sql = getDatabase();
  return sql`SELECT p.id, p.category_id AS "categoryId", p.name, p.description,
    p.image_url AS "imageUrl", p.price_cents AS price, p.available,
    p.add_ons AS "addOns", p.option_groups AS "optionGroups",
    p.subcategory_id AS "subcategoryId", p.subcategory_name AS "subcategoryName",
    p.customizable, p.starting_price AS "startingPrice"
    FROM osb.products p JOIN osb.categories c ON c.id = p.category_id
    WHERE p.available = true ORDER BY c.position, p.position, p.id LIMIT 500`;
}

// Restringe as gravações a comandos previamente definidos; os valores são enviados como parâmetros.
const operations = {
  confirmation: 'SELECT osb.order_confirmation($1::uuid) AS receipt',
  profile: 'SELECT * FROM osb.save_profile($1,$2,$3::date,$4,$5)',
  updateProfile: 'SELECT * FROM osb.update_profile($1,$2,$3)',
  address: 'SELECT * FROM osb.save_address($1::uuid,$2::jsonb,$3)',
  deleteAddress: 'SELECT osb.delete_address($1::uuid) AS deleted',
  checkout: 'SELECT * FROM osb.place_order($1::uuid,$2::jsonb)',
  review: 'SELECT * FROM osb.review_order($1::uuid,$2,$3)',
  coupon: 'SELECT osb.coupon_discount($1,$2) AS discount',
} as const;

// Executa a operação e a identificação do cliente na mesma transação para aplicar as regras de acesso.
export async function writeCustomer(
  operation: keyof typeof operations,
  userId: string | null,
  params: unknown[],
) {
  const sql = getDatabase();
  const [, rows] = await sql.transaction([
    sql`SELECT set_config('osb.user_id',${userId ?? ''},true)`,
    sql.query(operations[operation], params),
  ]);
  return rows[0];
}

// Consulta em conjunto as configurações, os horários, as áreas, as categorias e os prêmios da loja.
export async function readStore() {
  const sql = getDatabase();
  const [settings, hours, areas, categories, rewards] = await sql.transaction(
    [
      sql`SELECT name,phone,address,time_zone AS "timeZone",accepting_orders AS "acceptingOrders",osb.is_open() AS "isOpen",delivery_minutes AS "deliveryMinutes",pickup_minutes AS "pickupMinutes",ARRAY['delivery','pickup','local'] AS modalities FROM osb.store_settings WHERE id`,
      sql`SELECT weekday,opens_at AS "opensAt",closes_at AS "closesAt",enabled FROM osb.opening_hours ORDER BY weekday`,
      sql`SELECT id,neighborhood,city,state,fee_cents AS fee FROM osb.delivery_areas WHERE available ORDER BY neighborhood`,
      sql`SELECT id,name,points_per_real AS "pointsPerReal" FROM osb.categories ORDER BY position,id`,
      sql`SELECT id,name,required_points AS "requiredPoints" FROM osb.rewards WHERE available ORDER BY required_points,id`,
    ],
    { readOnly: true },
  );
  return { settings: settings[0], hours, areas, categories, rewards };
}

// Soma os lançamentos de pontos do cliente; sem lançamentos, o saldo retornado é zero.
export async function readLoyalty(userId: string) {
  const sql = getDatabase();
  const [, rows] = await sql.transaction(
    [
      sql`SELECT set_config('osb.user_id',${userId},true)`,
      sql`SELECT coalesce(sum(points),0)::integer AS balance FROM osb.loyalty_ledger WHERE user_id=${userId}`,
    ],
    { readOnly: true },
  );
  return rows[0];
}
