import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('PostgreSQL: RLS isola clientes, oculta visitantes e bloqueia escritas', async () => {
  const db = new PGlite();
  try {
    await db.exec(
      await readFile(new URL('../database/001-integration.sql', import.meta.url), 'utf8'),
    );
    await db.exec(`
      INSERT INTO osb.profiles(id,name) VALUES ('alice','Alice'),('bob','Bob');
      INSERT INTO osb.addresses(user_id,data) VALUES ('alice','{}'),('bob','{}');
      INSERT INTO osb.orders(user_id,data) VALUES ('alice','{}'),('bob','{}'),(NULL,'{}');
      INSERT INTO osb.products(id,category_id,name,price_cents,available)
        VALUES ('visible','burger','Burger',2000,true),('hidden','burger','Hidden',2000,false);
      SET ROLE osb_api;
    `);
    assert.deepEqual((await db.query('SELECT id FROM osb.products')).rows, [{ id: 'visible' }]);
    for (const table of ['profiles', 'addresses', 'orders']) {
      assert.equal((await db.query(`SELECT * FROM osb.${table}`)).rows.length, 0);
    }
    for (const id of ['alice', 'bob', "alice' OR true --"]) {
      await db.exec('BEGIN');
      await db.query("SELECT set_config('osb.user_id', $1, true)", [id]);
      for (const table of ['profiles', 'addresses', 'orders']) {
        const field = table === 'profiles' ? 'id' : 'user_id';
        const result = await db.query(`SELECT ${field} AS owner FROM osb.${table}`);
        assert.deepEqual(result.rows, id === 'alice' || id === 'bob' ? [{ owner: id }] : []);
      }
      await db.exec('COMMIT');
      assert.equal((await db.query('SELECT * FROM osb.orders')).rows.length, 0);
    }
    for (const statement of [
      "INSERT INTO osb.profiles(id,name) VALUES ('attacker','Attacker')",
      'UPDATE osb.products SET price_cents = 1',
      'DELETE FROM osb.orders',
      'CREATE TABLE osb.attacker(id text)',
    ]) {
      await assert.rejects(
        db.exec(statement),
        (error: unknown) => (error as { code?: string }).code === '42501',
      );
    }
  } finally {
    await db.close();
  }
});
