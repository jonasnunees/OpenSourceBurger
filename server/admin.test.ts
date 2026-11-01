import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('admin: permissions, finalization, audit and reports', async () => {
  const db = new PGlite();
  try {
    for (const name of (await readdir('database')).filter((n) => /^\d+-.*\.sql$/.test(n)).sort())
      await db.exec(await readFile(`database/${name}`, 'utf8'));
    await db.exec(`INSERT INTO osb.staff VALUES ('boss','admin'),('worker','employee');
   INSERT INTO osb.categories(id,name) VALUES ('burgers','Burgers');
   INSERT INTO osb.products(id,category_id,name,price_cents) VALUES ('burger','burgers','Burger',1000);
   INSERT INTO osb.orders(id,code,data,status,fulfillment,subtotal_cents,discount_cents,delivery_fee_cents,total_cents,payment)
    VALUES ('00000000-0000-4000-8000-000000000001','TEST','{}','pending','pickup',1000,0,0,1000,'{"method":"pix"}');
   INSERT INTO osb.order_items(order_id,product_id,name,quantity,unit_price_cents,points_per_real)
    VALUES ('00000000-0000-4000-8000-000000000001','burger','Burger',1,1000,0);
   SET ROLE osb_api;`);
    for (let attempt = 1; attempt <= 11; attempt++) {
      const result = await db.query<{ allowed: boolean }>(
        "SELECT osb.staff_login_attempt('admin') AS allowed",
      );
      assert.equal(result.rows[0].allowed, attempt <= 10);
    }
    const action = async (user: string, name: string, input: object = {}) => {
      await db.query("SELECT set_config('osb.user_id',$1,false)", [user]);
      return (
        await db.query<{ result: unknown }>('SELECT osb.admin_action($1,$2::jsonb) AS result', [
          name,
          JSON.stringify(input),
        ])
      ).rows[0].result;
    };
    for (const user of ['', 'customer']) await assert.rejects(action(user, 'session'), /FORBIDDEN/);
    assert.deepEqual(await action('worker', 'session'), { role: 'employee' });
    assert.deepEqual(await action('boss', 'products'), [
      {
        id: 'burger',
        name: 'Burger',
        available: true,
        categoryId: 'burgers',
        categoryName: 'Burgers',
      },
    ]);
    for (const name of [
      'dashboard',
      'coupons',
      'save-coupon',
      'products',
      'availability',
      'staff',
      'save-staff',
      'audit',
    ])
      await assert.rejects(action('worker', name), /FORBIDDEN/);
    await assert.rejects(
      db.exec("INSERT INTO osb.staff VALUES ('attacker','admin')"),
      /permission denied/,
    );
    const period = { start: '2020-01-01', end: '2020-01-02' };
    assert.deepEqual(await action('worker', 'orders', period), []);
    const update = {
      id: '00000000-0000-4000-8000-000000000001',
      previous: 'pending',
      status: 'cancelled',
      reason: '',
    };
    await assert.rejects(action('worker', 'status', update), /REASON_REQUIRED/);
    await action('worker', 'status', { ...update, status: 'completed' });
    await assert.rejects(
      action('worker', 'status', { ...update, status: 'preparing' }),
      /STALE_ORDER/,
    );
    await assert.rejects(
      action('worker', 'status', { ...update, previous: 'completed', reason: 'Cancelamento' }),
      /FINAL_ORDER/,
    );
    await action('boss', 'save-coupon', {
      code: 'DAY',
      kind: 'percent',
      amount: 10,
      minimum: 0,
      start: '2026-01-01T00:00:00Z',
      end: '2026-01-02T00:00:00Z',
      maxUses: '',
      perUser: 1,
      active: true,
    });
    assert.equal(((await action('boss', 'coupons')) as unknown[]).length, 1);
    await assert.rejects(
      action('boss', 'save-staff', { userId: 'boss', role: 'remove' }),
      /INVALID_STAFF/,
    );
    assert.equal(((await action('boss', 'audit')) as unknown[]).length, 2);
    const day = new Date().toISOString().slice(0, 10);
    const report = (await action('boss', 'dashboard', { start: day, end: day })) as {
      total: number;
      count: number;
    };
    assert.equal(report.total, 1000);
    assert.equal(report.count, 1);
    await action('boss', 'save-staff', { userId: 'worker', role: 'remove' });
    await assert.rejects(action('worker', 'session'), /FORBIDDEN/);
  } finally {
    await db.close();
  }
});
