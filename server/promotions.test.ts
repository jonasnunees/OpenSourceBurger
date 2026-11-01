/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { applyMigrations } from './migrations.ts';

test('promoções: seis ofertas, todas as modalidades e rollback de carrinho misto', async () => {
  const db = new PGlite();
  try {
    const files = (await readdir('database')).filter((file) => /^\d+-.*\.sql$/.test(file)).sort();
    const migrations = await Promise.all(
      files.map(async (name) => {
        const sql = await readFile(`database/${name}`, 'utf8');
        return { name, sql, checksum: createHash('sha256').update(sql).digest('hex') };
      }),
    );
    await applyMigrations(
      {
        query: async (sql, values) =>
          values === undefined && sql.includes(';') ? db.exec(sql) : db.query(sql, values),
      },
      migrations,
    );
    const seed = JSON.parse(await readFile('database/seed.json', 'utf8')) as {
      products: { id: string; name: string; price: number }[];
    };
    const promotions = seed.products.filter((item) => item.id.startsWith('promo_'));
    assert.equal(promotions.length, 6);
    await db.exec(`
      INSERT INTO osb.categories(id,name) VALUES ('promotions','Promoções');
      UPDATE osb.store_settings SET accepting_orders=true;
      INSERT INTO osb.opening_hours SELECT i,'00:00','23:59:59',true FROM generate_series(0,6) i;
      INSERT INTO osb.delivery_areas(id,neighborhood,city,state,fee_cents) VALUES ('centro','Centro','Cidade','RJ',500);
    `);
    for (const product of promotions)
      await db.query(
        'INSERT INTO osb.products(id,category_id,name,price_cents) VALUES ($1,$2,$3,$4)',
        [product.id, 'promotions', product.name, product.price],
      );
    await db.exec('SET ROLE osb_api');
    const allowed: Record<string, string[]> = {
      promo_1: ['delivery', 'pickup'],
      promo_2: ['pickup'],
      promo_3: ['delivery', 'pickup'],
      promo_4: ['delivery'],
      promo_5: ['delivery', 'pickup'],
      promo_6: ['pickup'],
    };
    for (const product of promotions) {
      for (const mode of ['delivery', 'pickup', 'local']) {
        const input = {
          fulfillment: mode,
          payment: { method: 'pix' },
          customer: { name: 'Cliente Teste', phone: '22999999999' },
          deliveryAreaId: 'centro',
          address: {
            city: 'Cidade',
            state: 'RJ',
            neighborhood: 'Centro',
            postalCode: '28940000',
            street: 'Rua Teste',
            number: '1',
          },
          items: [{ productId: product.id, quantity: 1, price: 0 }],
          total: 0,
        };
        const place = () =>
          db.query<{ total_cents: number }>('SELECT * FROM osb.place_order($1,$2)', [
            randomUUID(),
            JSON.stringify(input),
          ]);
        if (allowed[product.id].includes(mode)) {
          const order = await place();
          assert.equal(order.rows[0].total_cents, product.price + (mode === 'delivery' ? 500 : 0));
        } else await assert.rejects(place(), /PROMOTION_FULFILLMENT/);
      }
    }
    const mixed = {
      fulfillment: 'pickup',
      payment: { method: 'pix' },
      customer: { name: 'Cliente Teste', phone: '22999999999' },
      items: [
        { productId: 'promo_2', quantity: 1 },
        { productId: 'promo_4', quantity: 1 },
      ],
    };
    await assert.rejects(
      db.query('SELECT * FROM osb.place_order($1,$2)', [randomUUID(), JSON.stringify(mixed)]),
      /PROMOTION_FULFILLMENT/,
    );
    await db.exec('RESET ROLE');
    assert.equal((await db.query('SELECT id FROM osb.orders')).rows.length, 9);
    assert.equal((await db.query('SELECT id FROM osb.order_items')).rows.length, 9);
    assert.equal((await db.query('SELECT id FROM osb.order_events')).rows.length, 9);
  } finally {
    await db.close();
  }
});
