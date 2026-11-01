// One-time operation explicitly requested for the initial order-number rollout.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { neon } from '@neondatabase/serverless';

if (!process.argv.includes('--confirm-delete-all-orders')) {
  throw new Error('Requires --confirm-delete-all-orders. Deletes every order and its dependent records.');
}
const url = new URL(process.env.DATABASE_ADMIN_URL);
url.hostname = url.hostname.replace('-pooler', '');
const sql = neon(url.toString());
const name = '009-order-numbers.sql';
const migration = await readFile(`database/${name}`, 'utf8');
const checksum = createHash('sha256').update(migration).digest('hex');
const results = await sql.transaction([
  sql.query('SELECT pg_advisory_xact_lock(619281)'),
  sql.query('LOCK TABLE osb.orders IN ACCESS EXCLUSIVE MODE'),
  sql.query(`DO $$ BEGIN
    IF EXISTS (SELECT FROM osb.schema_migrations WHERE name='009-order-numbers.sql') THEN
      RAISE EXCEPTION 'Order-number rollout already applied; refusing to reset again';
    END IF;
    IF NOT EXISTS (SELECT FROM osb.orders WHERE code='OSB-261101-5833cad8facb489bbde7c870ab55e469') THEN
      RAISE EXCEPTION 'Expected order not found; refusing to reset a different database';
    END IF;
  END $$`),
  sql.query('SELECT count(*)::int AS deleted_orders FROM osb.orders'),
  ...['reviews', 'loyalty_ledger', 'coupon_uses', 'order_events', 'order_items', 'orders'].map(
    (table) => sql.query(`DELETE FROM osb.${table}`),
  ),
  sql.query('GRANT CREATE ON SCHEMA osb TO osb_writer'),
  sql.query(`DO $rollout$ BEGIN EXECUTE $migration$
    ${migration.replace(/^BEGIN;\s*/, '').replace(/COMMIT;\s*$/, '')}
  $migration$; END $rollout$`),
  sql.query('REVOKE CREATE ON SCHEMA osb FROM osb_writer'),
  sql.query('INSERT INTO osb.schema_migrations(name,checksum) VALUES($1,$2)', [name, checksum]),
  sql.query('SELECT count(*)::int AS remaining_orders FROM osb.orders'),
  sql.query('SELECT last_value::text, is_called FROM osb.order_number_seq'),
]);
console.log(JSON.stringify(results.filter((rows) => rows.length), null, 2));
