/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { applyMigrations } from './migrations.ts';

test('order numbers start at #0001, ignore supplied codes and continue beyond #9999', async () => {
  const db = new PGlite();
  try {
    const files = (await readdir('database')).filter((name) => /^\d+-.*\.sql$/.test(name)).sort();
    const migrations = await Promise.all(
      files.map(async (name) => {
        const sql = await readFile(`database/${name}`, 'utf8');
        return { name, sql, checksum: createHash('sha256').update(sql).digest('hex') };
      }),
    );
    await applyMigrations(
      { query: async (sql, values) => (values ? db.query(sql, values) : db.exec(sql)) },
      migrations,
    );
    const insert = async () =>
      (
        await db.query<{ code: string }>(
          "INSERT INTO osb.orders(data,code) VALUES ('{}','OSB-ignored') RETURNING code",
        )
      ).rows[0].code;
    assert.equal(await insert(), '#0001');
    assert.equal(await insert(), '#0002');
    await db.query("SELECT setval('osb.order_number_seq',9998,true)");
    assert.equal(await insert(), '#9999');
    assert.equal(await insert(), '#10000');
    assert.equal(await insert(), '#10001');
    await db.exec('SET ROLE osb_api');
    await assert.rejects(db.query("SELECT nextval('osb.order_number_seq')"), /permission denied/);
  } finally {
    await db.close();
  }
});
