/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('migração recusa papel existente com permissões excessivas', async () => {
  const db = new PGlite();
  try {
    await db.exec('CREATE ROLE osb_api NOLOGIN INHERIT');
    await assert.rejects(
      db.exec(await readFile(new URL('../database/001-integration.sql', import.meta.url), 'utf8')),
      /Unsafe existing osb_api role/,
    );
    await db.exec('ROLLBACK');
    assert.equal((await db.query("SELECT FROM pg_tables WHERE schemaname='osb'")).rows.length, 0);
  } finally {
    await db.close();
  }
});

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

test('atualização de perfil só altera campos suportados do cliente autenticado', async () => {
  const db = new PGlite();
  try {
    for (const file of ['001-integration.sql', '002-commerce.sql', '004-profile-update.sql']) {
      await db.exec(await readFile(new URL(`../database/${file}`, import.meta.url), 'utf8'));
    }
    await db.exec(`
      INSERT INTO osb.profiles(id,name,phone,birth_date,marketing,terms_accepted_at)
        VALUES ('alice','Alice Old','22999999999','1990-01-02',false,'2020-01-01'),
               ('bob','Bob Old','22988888888','1991-02-03',false,'2020-01-01');
      SET ROLE osb_api;
      BEGIN;
      SELECT set_config('osb.user_id','alice',true);
    `);
    await db.query('SELECT * FROM osb.update_profile($1,$2,$3)', ['Alice Updated', null, true]);
    assert.deepEqual(
      (
        await db.query(
          `SELECT id,name,phone,marketing,
            birth_date='1990-01-02'::date AND terms_accepted_at='2020-01-01'::timestamptz AS unchanged
          FROM osb.profiles`,
        )
      ).rows,
      [{ id: 'alice', name: 'Alice Updated', phone: null, marketing: true, unchanged: true }],
    );
    await db.exec('COMMIT');
    await db.exec("SELECT set_config('osb.user_id','alice',false)");
    await assert.rejects(
      db.query('SELECT * FROM osb.update_profile($1,$2,$3)', ['Alice Updated', '123', false]),
      (error: unknown) => (error as { code?: string }).code === '22023',
    );
    await db.exec("SELECT set_config('osb.user_id','bob',false)");
    assert.equal(
      (await db.query<{ name: string }>('SELECT name FROM osb.profiles WHERE id=$1', ['bob']))
        .rows[0].name,
      'Bob Old',
    );
  } finally {
    await db.close();
  }
});
