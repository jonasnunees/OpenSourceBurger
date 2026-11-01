/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { applyMigrations, seedDatabase } from './migrations.ts';
import type { Seed, SqlClient } from './migrations.ts';

test('migrações e seed podem ser repetidos sem sobrescrever dados operacionais', async () => {
  const db = new PGlite();
  const client: SqlClient = {
    query: async (sql, values) =>
      values === undefined && sql.includes(';') ? db.exec(sql) : db.query(sql, values),
  };
  try {
    const migrations = await Promise.all(
      [
        '001-integration.sql',
        '002-commerce.sql',
        '003-store-contact.sql',
        '004-order-confirmation.sql',
        '004-profile-update.sql',
        '006-catalog-presentation.sql',
        '007-promotion-rules.sql',
        '008-loyalty-redemption.sql',
      ].map(async (name) => {
        const sql = await readFile(new URL(`../database/${name}`, import.meta.url), 'utf8');
        return { name, sql, checksum: createHash('sha256').update(sql).digest('hex') };
      }),
    );
    await applyMigrations(client, migrations);
    await applyMigrations(client, migrations);
    assert.equal(
      (
        await db.query<{ allowed: boolean }>(
          "SELECT has_schema_privilege('osb_writer','osb','CREATE') AS allowed",
        )
      ).rows[0].allowed,
      false,
    );
    assert.deepEqual((await db.query('SELECT phone,address FROM osb.store_settings')).rows[0], {
      phone: null,
      address: null,
    });
    await assert.rejects(
      applyMigrations(client, [{ ...migrations[0], checksum: 'changed' }]),
      /alterada/,
    );
    const seed = JSON.parse(
      await readFile(new URL('../database/seed.json', import.meta.url), 'utf8'),
    ) as Seed;
    assert.equal(new Set(seed.products.map((p) => p.id)).size, seed.products.length);
    assert.equal(new Set(seed.rewards.map((r) => r.id)).size, 38);
    await seedDatabase(client, seed);
    await db.query('UPDATE osb.products SET price_cents=1234 WHERE id=$1', [seed.products[0].id]);
    await seedDatabase(client, seed);
    assert.equal(
      (await db.query<{ count: number }>('SELECT count(*)::integer AS count FROM osb.products'))
        .rows[0].count,
      88,
    );
    assert.equal(
      (
        await db.query<{ price_cents: number }>(
          'SELECT price_cents FROM osb.products WHERE id=$1',
          [seed.products[0].id],
        )
      ).rows[0].price_cents,
      1234,
    );
    assert.equal(
      (
        await db.query<{ accepting_orders: boolean }>(
          'SELECT accepting_orders FROM osb.store_settings',
        )
      ).rows[0].accepting_orders,
      false,
    );
    // Todos os produtos reais são compráveis com seleções mínimas válidas.
    await db.exec(
      "UPDATE osb.store_settings SET accepting_orders=true; UPDATE osb.opening_hours SET opens_at='00:00',closes_at='23:59:59'; SET ROLE osb_api",
    );
    for (const product of seed.products) {
      const groups = product.optionGroups as { minSelections: number; options: { id: string }[] }[];
      const ids = groups.flatMap((g) => g.options.slice(0, g.minSelections).map((o) => o.id));
      await db.query('SELECT id FROM osb.place_order($1,$2)', [
        crypto.randomUUID(),
        JSON.stringify({
          fulfillment: product.id === 'promo_4' ? 'delivery' : 'pickup',
          deliveryAreaId: seed.deliveryAreas[0].id,
          address: {
            ...seed.deliveryAreas[0],
            postalCode: '28940000',
            street: 'Rua Teste',
            number: '1',
          },
          customer: { name: 'Seed Test', phone: '22999999999' },
          payment: { method: 'pix' },
          items: [{ productId: product.id, quantity: 1, selectionIds: ids }],
        }),
      ]);
    }
  } finally {
    await db.close();
  }
});
