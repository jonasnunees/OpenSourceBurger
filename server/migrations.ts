/**
 * Aplica os arquivos de evolução do banco e insere os dados iniciais.
 * Migrações são alterações ordenadas que mantêm a estrutura do banco compatível com a aplicação.
 */
export interface SqlClient {
  query(sql: string, values?: unknown[]): Promise<unknown>;
}
export async function applyMigrations(
  client: SqlClient,
  migrations: { name: string; sql: string; checksum: string }[],
) {
  await client.query('SELECT pg_advisory_lock(619281)');
  try {
    await client.query(
      'CREATE SCHEMA IF NOT EXISTS osb; CREATE TABLE IF NOT EXISTS osb.schema_migrations(name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    for (const migration of migrations) {
      const existing = (await client.query(
        'SELECT checksum FROM osb.schema_migrations WHERE name=$1',
        [migration.name],
      )) as { rows: { checksum: string }[] };
      if (existing.rows.length) {
        if (existing.rows[0].checksum !== migration.checksum)
          throw new Error('Migração aplicada foi alterada.');
        continue;
      }
      await client.query('BEGIN');
      try {
        // PostgreSQL exige CREATE no schema para transferir funções a esse papel.
        // A permissão existe somente dentro da transação de manutenção.
        await client.query(
          "DO $$ BEGIN IF EXISTS (SELECT FROM pg_roles WHERE rolname='osb_writer') THEN GRANT CREATE ON SCHEMA osb TO osb_writer; END IF; END $$",
        );
        await client.query(
          migration.sql.replace(/^\s*(?:--[^\n]*\n\s*)*BEGIN;\s*/, '').replace(/COMMIT;\s*$/, ''),
        );
        await client.query(
          "DO $$ BEGIN IF EXISTS (SELECT FROM pg_roles WHERE rolname='osb_writer') THEN REVOKE CREATE ON SCHEMA osb FROM osb_writer; END IF; END $$",
        );
        await client.query('INSERT INTO osb.schema_migrations(name,checksum) VALUES($1,$2)', [
          migration.name,
          migration.checksum,
        ]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock(619281)');
  }
}
export interface Seed {
  categories: { id: string; name: string; position: number; pointsPerReal: number }[];
  products: {
    id: string;
    categoryId: string;
    name: string;
    description: string;
    imageUrl: string | null;
    price: number;
    position: number;
    addOns: unknown[];
    optionGroups: unknown[];
    subcategoryId?: string | null;
    subcategoryName?: string | null;
    customizable?: boolean;
    startingPrice?: boolean;
  }[];
  rewards: { id: string; name: string; requiredPoints: number }[];
  deliveryAreas: { id: string; neighborhood: string; city: string; state: string; fee: number }[];
  openingHours: { weekday: number; opensAt: string; closesAt: string }[];
}
export async function seedDatabase(client: SqlClient, seed: Seed) {
  await client.query('BEGIN');
  try {
    for (const c of seed.categories)
      await client.query(
        'INSERT INTO osb.categories(id,name,position,points_per_real) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',
        [c.id, c.name, c.position, c.pointsPerReal],
      );
    for (const p of seed.products)
      await client.query(
        'INSERT INTO osb.products(id,category_id,name,description,image_url,price_cents,position,add_ons,option_groups) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING',
        [
          p.id,
          p.categoryId,
          p.name,
          p.description,
          p.imageUrl,
          p.price,
          p.position,
          JSON.stringify(p.addOns),
          JSON.stringify(p.optionGroups),
        ],
      );
    for (const p of seed.products)
      await client.query(
        'UPDATE osb.products SET subcategory_id=$2,subcategory_name=$3,customizable=$4,starting_price=$5 WHERE id=$1',
        [
          p.id,
          p.subcategoryId ?? null,
          p.subcategoryName ?? null,
          p.customizable ?? false,
          p.startingPrice ?? false,
        ],
      );
    for (const r of seed.rewards)
      await client.query(
        'INSERT INTO osb.rewards(id,name,required_points) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',
        [r.id, r.name, r.requiredPoints],
      );
    for (const a of seed.deliveryAreas)
      await client.query(
        'INSERT INTO osb.delivery_areas(id,neighborhood,city,state,fee_cents) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
        [a.id, a.neighborhood, a.city, a.state, a.fee],
      );
    for (const h of seed.openingHours)
      await client.query(
        'INSERT INTO osb.opening_hours(weekday,opens_at,closes_at) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',
        [h.weekday, h.opensAt, h.closesAt],
      );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
