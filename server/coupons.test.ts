/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('cupons: validade, mínimo, teto e recálculo usam a função atual', async () => {
  const db = new PGlite();
  try {
    for (const file of ['001-integration.sql', '002-commerce.sql'])
      await db.exec(await readFile(new URL(`../database/${file}`, import.meta.url), 'utf8'));
    await db.exec(`
      INSERT INTO osb.profiles(id,name,phone) VALUES ('qa','Teste','22999999999');
      INSERT INTO osb.coupons(code,kind,amount,starts_at,expires_at,minimum_subtotal_cents,maximum_discount_cents)
      VALUES ('PERCENT','percent',50,now()-interval '1 day',now()+interval '1 day',3000,500),
        ('FIXED','fixed',5000,now()-interval '1 day',now()+interval '1 day',0,NULL),
        ('EXPIRED','fixed',500,now()-interval '1 day',now()-interval '1 second',0,NULL);
      INSERT INTO osb.coupons(code,kind,amount,starts_at,expires_at,active,max_uses)
      VALUES ('FUTURE','fixed',500,now()+interval '1 hour',now()+interval '1 day',true,NULL),
        ('INACTIVE','fixed',500,now(),now()+interval '1 day',false,NULL);
      INSERT INTO osb.profiles(id,name,phone) VALUES ('other','Outro','22988888888');
      INSERT INTO osb.coupons(code,kind,amount,expires_at,max_uses)
        VALUES ('GLOBAL','fixed',500,now()+interval '1 day',1),
          ('USERLIMIT','fixed',500,now()+interval '1 day',NULL);
      WITH placed AS (INSERT INTO osb.orders(user_id,data) VALUES ('qa','{}'),('qa','{}') RETURNING id)
      INSERT INTO osb.coupon_uses(order_id,code,user_id)
        SELECT id,CASE WHEN row_number() OVER ()=1 THEN 'GLOBAL' ELSE 'USERLIMIT' END,'qa' FROM placed;
      SET ROLE osb_api;
      SELECT set_config('osb.user_id','qa',false);
    `);
    const discount = async (code: string, subtotal: number) =>
      (
        await db.query<{ value: number }>('SELECT osb.coupon_discount($1,$2) AS value', [
          code,
          subtotal,
        ])
      ).rows[0].value;
    assert.equal(await discount('PERCENT', 4000), 500);
    await assert.rejects(discount('PERCENT', 2000), /INVALID_COUPON/);
    assert.equal(await discount('FIXED', 4000), 4000);
    assert.equal(await discount('FIXED', 2000), 2000);
    assert.equal(await discount('FIXED', 0), 0);
    for (const code of ['EXPIRED', 'FUTURE', 'INACTIVE', 'MISSING'])
      await assert.rejects(discount(code, 4000), /INVALID_COUPON/);
    await assert.rejects(discount('USERLIMIT', 4000), /INVALID_COUPON/);
    await db.exec("SELECT set_config('osb.user_id','other',false)");
    await assert.rejects(discount('GLOBAL', 4000), /INVALID_COUPON/);
    assert.equal(await discount('USERLIMIT', 4000), 500);
    await db.exec("SELECT set_config('osb.user_id','',false)");
    await assert.rejects(discount('FIXED', 4000), /AUTH_REQUIRED/);
  } finally {
    await db.close();
  }
});
