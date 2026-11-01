/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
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

test('resgate no pedido: saldo, snapshot, retry, rollback, permissões e devolução', async () => {
  const db = new PGlite();
  try {
    for (const file of ['001-integration.sql', '002-commerce.sql', '008-loyalty-redemption.sql'])
      await db.exec(await readFile(new URL(`../database/${file}`, import.meta.url), 'utf8'));
    await db.exec(`
      INSERT INTO osb.profiles(id,name,phone) VALUES ('alice','Alice Cliente','22999999999'),('bob','Bob Cliente','22999999999');
      INSERT INTO osb.categories(id,name,points_per_real) VALUES ('food','Lanches',1);
      INSERT INTO osb.products(id,category_id,name,price_cents) VALUES ('burger','food','Lanche',10000);
      INSERT INTO osb.rewards(id,name,required_points) VALUES ('gift','Batata',60);
      UPDATE osb.store_settings SET accepting_orders=true;
      INSERT INTO osb.opening_hours SELECT i,'00:00','23:59:59',true FROM generate_series(0,6) i;
      SET ROLE osb_api;
      SELECT set_config('osb.user_id','alice',false);
    `);
    const payload = {
      fulfillment: 'pickup',
      payment: { method: 'at-store' },
      items: [{ productId: 'burger', quantity: 1 }],
    };
    const place = async (input: unknown, key = randomUUID()) =>
      (
        await db.query<{ id: string; data: { reward?: { name: string; requiredPoints: number } } }>(
          'SELECT * FROM osb.place_order($1,$2)',
          [key, JSON.stringify(input)],
        )
      ).rows[0];
    const balance = async () =>
      (
        await db.query<{ balance: number }>(
          "SELECT coalesce(sum(points),0)::integer AS balance FROM osb.loyalty_ledger WHERE user_id='alice'",
        )
      ).rows[0].balance;
    const earning = await place(payload);
    await db.exec('RESET ROLE');
    await db.query("SELECT osb.set_order_status($1,'preparing','operator')", [earning.id]);
    await db.query("SELECT osb.set_order_status($1,'completed','operator')", [earning.id]);
    assert.equal(await balance(), 100);
    await db.exec('SET ROLE osb_api');
    await assert.rejects(place({ ...payload, rewardId: 'missing' }), /REWARD_UNAVAILABLE/);
    const key = randomUUID();
    const input = { ...payload, rewardId: 'gift' };
    const redeemed = await place(input, key);
    assert.deepEqual(redeemed.data.reward, { id: 'gift', name: 'Batata', requiredPoints: 60 });
    assert.equal(await balance(), 40);
    assert.equal((await place(input, key)).id, redeemed.id);
    assert.equal(await balance(), 40);
    await assert.rejects(place({ ...payload, rewardId: 'gift' }), /INSUFFICIENT_POINTS/);
    await assert.rejects(place(payload, key), /REQUEST_CONFLICT/);
    await assert.rejects(
      db.query('SELECT * FROM osb.place_order_without_reward($1,$2)', [
        randomUUID(),
        JSON.stringify(payload),
      ]),
      /permission denied/,
    );
    assert.equal(
      (await db.query<{ count: number }>('SELECT count(*)::integer AS count FROM osb.orders'))
        .rows[0].count,
      2,
    );
    await db.exec("SELECT set_config('osb.user_id','bob',false)");
    assert.equal((await db.query('SELECT * FROM osb.loyalty_ledger')).rows.length, 0);
    await assert.rejects(place(input), /INSUFFICIENT_POINTS/);
    await db.exec("SELECT set_config('osb.user_id','',false)");
    await assert.rejects(
      place({ ...input, customer: { name: 'Visitante', phone: '22999999999' } }),
      /AUTH_REQUIRED/,
    );
    await db.exec(
      "RESET ROLE; UPDATE osb.rewards SET name='Outro',required_points=999,available=false",
    );
    await db.exec("SET ROLE osb_api; SELECT set_config('osb.user_id','alice',false)");
    assert.deepEqual((await place(input, key)).data.reward, redeemed.data.reward);
    await db.exec('RESET ROLE');
    await db.query("SELECT osb.set_order_status($1,'cancelled','operator')", [redeemed.id]);
    await db.query("SELECT osb.set_order_status($1,'cancelled','operator')", [redeemed.id]);
    assert.equal(await balance(), 100);
    assert.equal(
      (await db.query("SELECT * FROM osb.loyalty_ledger WHERE reason='redemption-cancelled'")).rows
        .length,
      1,
    );
  } finally {
    await db.close();
  }
});
