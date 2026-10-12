import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('fidelidade: multiplicadores 0/1/2, arredondamento por item, snapshot e estorno', async () => {
  const db = new PGlite();
  try {
    for (const file of ['001-integration.sql', '002-commerce.sql'])
      await db.exec(await readFile(new URL(`../database/${file}`, import.meta.url), 'utf8'));
    await db.exec(`
      INSERT INTO osb.profiles(id,name,phone) VALUES ('customer','Cliente','22999999999');
      INSERT INTO osb.categories(id,name,points_per_real) VALUES ('zero','Doces',0),('one','Bebidas',1),('two','Tradicionais',2);
      INSERT INTO osb.products(id,category_id,name,price_cents) VALUES ('sweet','zero','Doce',199),('drink','one','Bebida',199),('burger','two','Lanche',199);
      UPDATE osb.store_settings SET accepting_orders=true;
      INSERT INTO osb.opening_hours SELECT i,'00:00','23:59:59',true FROM generate_series(0,6) i;
      SET ROLE osb_api;
      SELECT set_config('osb.user_id','customer',false);
    `);
    const { rows } = await db.query<{ id: string }>('SELECT * FROM osb.place_order($1,$2)', [
      randomUUID(),
      JSON.stringify({
        fulfillment: 'pickup',
        payment: { method: 'at-store' },
        items: [
          { productId: 'sweet', quantity: 2 },
          { productId: 'drink', quantity: 1 },
          { productId: 'burger', quantity: 2 },
        ],
      }),
    ]);
    await db.exec('RESET ROLE');
    const total = async () =>
      (
        await db.query<{ balance: number }>(
          'SELECT coalesce(sum(points),0)::integer AS balance FROM osb.loyalty_ledger',
        )
      ).rows[0].balance;
    assert.equal(await total(), 0);
    await db.exec('UPDATE osb.categories SET points_per_real=0');
    for (const status of ['preparing', 'completed', 'completed'])
      await db.query('SELECT osb.set_order_status($1,$2,$3)', [rows[0].id, status, 'operator']);
    assert.equal(await total(), 8); // floor(1.99) + floor(1.99 * 2 * 2), usando snapshot.
    await db.query('SELECT osb.set_order_status($1,$2,$3)', [rows[0].id, 'cancelled', 'operator']);
    assert.equal(await total(), 0);
  } finally {
    await db.close();
  }
});
