/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('commerce: preços, cupons, endereços, pedidos, status e pontos são transacionais', async () => {
  const db = new PGlite();
  try {
    for (const file of ['001-integration.sql', '002-commerce.sql', '004-order-confirmation.sql']) {
      await db.exec(await readFile(new URL(`../database/${file}`, import.meta.url), 'utf8'));
    }
    await db.exec(`
      INSERT INTO osb.categories(id,name,points_per_real) VALUES ('burgers','Burgers',2);
      INSERT INTO osb.products(id,category_id,name,price_cents,add_ons)
        VALUES ('burger','burgers','Burger',2000,'[{"id":"cheese","name":"Cheese","price":250,"available":true}]');
      INSERT INTO osb.profiles(id,name,phone) VALUES ('alice','Alice','22999999999'),('bob','Bob','22988888888');
      UPDATE osb.store_settings SET accepting_orders=true;
      INSERT INTO osb.opening_hours SELECT i,'00:00','23:59:59',true FROM generate_series(0,6) i;
      INSERT INTO osb.coupons(code,kind,amount,expires_at,max_uses)
        VALUES ('SAVE','percent',10,now()+interval '1 day',1);
      INSERT INTO osb.delivery_areas(id,neighborhood,city,state,fee_cents)
        VALUES ('centro','Centro','São Pedro da Aldeia','RJ',500);
      SET ROLE osb_api;
      SELECT set_config('osb.user_id','alice',false);
    `);
    const payload = {
      fulfillment: 'pickup',
      payment: { method: 'at-store' },
      couponCode: 'SAVE',
      items: [{ productId: 'burger', quantity: 2, selectionIds: ['cheese'], price: 1 }],
      total: 1,
    };
    const place = async (input: unknown, key = randomUUID()) => {
      const { rows } = await db.query<{ id: string; total_cents: number; subtotal_cents: number }>(
        'SELECT * FROM osb.place_order($1,$2)',
        [key, JSON.stringify(input)],
      );
      return rows[0];
    };
    const key = randomUUID();
    for (const statement of [
      'UPDATE osb.products SET price_cents=1',
      'DELETE FROM osb.loyalty_ledger',
      'DELETE FROM osb.coupons',
    ]) {
      await assert.rejects(
        db.exec(statement),
        (error: unknown) => (error as { code: string }).code === '42501',
      );
    }
    const order = await place(payload, key);
    assert.equal(order.subtotal_cents, 4500);
    assert.equal(order.total_cents, 4050);
    const receipt = await db.query<{
      receipt: { id: string; total_cents: number; request_key?: string };
    }>('SELECT osb.order_confirmation($1) AS receipt', [key]);
    assert.equal(receipt.rows[0].receipt.id, order.id);
    assert.equal(receipt.rows[0].receipt.total_cents, 4050);
    assert.equal(receipt.rows[0].receipt.request_key, undefined);
    await assert.rejects(
      db.query('SELECT osb.order_confirmation($1)', [randomUUID()]),
      /NOT_FOUND/,
    );
    await db.exec("SELECT set_config('osb.user_id','bob',false)");
    await assert.rejects(db.query('SELECT osb.order_confirmation($1)', [key]), /NOT_FOUND/);
    await db.exec("SELECT set_config('osb.user_id','alice',false)");
    assert.equal((await place(payload, key)).id, order.id);
    await assert.rejects(place({ ...payload, total: 2 }, key), /REQUEST_CONFLICT/);
    await assert.rejects(place(payload), /INVALID_COUPON/);
    assert.equal((await db.query('SELECT * FROM osb.orders')).rows.length, 1);
    await assert.rejects(
      place({
        ...payload,
        couponCode: undefined,
        items: [{ productId: 'burger', quantity: 1, selectionIds: ['fake'] }],
      }),
      /INVALID_SELECTION/,
    );
    await assert.rejects(
      db.query('SELECT osb.set_order_status($1,$2,$3)', [order.id, 'completed', 'alice']),
      (error: unknown) => (error as { code: string }).code === '42501',
    );
    await db.exec("SELECT set_config('osb.user_id','bob',false)");
    assert.equal((await db.query('SELECT * FROM osb.orders')).rows.length, 0);
    const address = {
      recipient: 'Bob',
      postalCode: '28940000',
      street: 'Rua A',
      number: '1',
      neighborhood: 'Centro',
      city: 'São Pedro da Aldeia',
      state: 'RJ',
    };
    const saved = await db.query<{ id: string }>('SELECT * FROM osb.save_address(NULL,$1,true)', [
      JSON.stringify(address),
    ]);
    const second = await db.query<{ id: string }>('SELECT * FROM osb.save_address(NULL,$1,true)', [
      JSON.stringify(address),
    ]);
    assert.equal((await db.query('SELECT * FROM osb.addresses WHERE is_primary')).rows.length, 1);
    await db.query('SELECT osb.delete_address($1)', [second.rows[0].id]);
    assert.equal(
      (await db.query<{ id: string }>('SELECT id FROM osb.addresses WHERE is_primary')).rows[0].id,
      saved.rows[0].id,
    );
    await db.exec("SELECT set_config('osb.user_id','alice',false)");
    await assert.rejects(
      db.query('SELECT osb.delete_address($1)', [saved.rows[0].id]),
      /ADDRESS_NOT_FOUND/,
    );
    await db.exec('RESET ROLE');
    for (const status of ['preparing', 'completed', 'completed']) {
      await db.query('SELECT osb.set_order_status($1,$2,$3)', [order.id, status, 'operator']);
    }
    await db.exec("SET ROLE osb_api; SELECT set_config('osb.user_id','alice',false)");
    await db.query('SELECT osb.review_order($1,5,$2)', [order.id, 'Ótimo']);
    await assert.rejects(
      db.query('SELECT osb.review_order($1,5,$2)', [order.id, 'Duplicado']),
      (error: unknown) => (error as { code: string }).code === '23505',
    );
    await db.exec("SELECT set_config('osb.user_id','bob',false)");
    await assert.rejects(
      db.query('SELECT osb.review_order($1,5,$2)', [order.id, 'Outro cliente']),
      /ORDER_NOT_FOUND/,
    );
    await db.exec('RESET ROLE');
    assert.equal(
      (
        await db.query<{ points: number }>(
          'SELECT sum(points)::integer AS points FROM osb.loyalty_ledger',
        )
      ).rows[0].points,
      90,
    );
    await db.query('SELECT osb.set_order_status($1,$2,$3)', [order.id, 'cancelled', 'operator']);
    assert.equal(
      (
        await db.query<{ points: number }>(
          'SELECT sum(points)::integer AS points FROM osb.loyalty_ledger',
        )
      ).rows[0].points,
      0,
    );
    await assert.rejects(
      db.query('SELECT osb.set_order_status($1,$2,$3)', [order.id, 'pending', 'operator']),
      /INVALID_STATUS_TRANSITION/,
    );
    await db.exec("SET ROLE osb_api; SELECT set_config('osb.user_id','',false)");
    const guestKey = randomUUID();
    const guest = await place(
      {
        fulfillment: 'local',
        payment: { method: 'at-store' },
        customer: { name: 'Guest', phone: '22999999999' },
        items: [{ productId: 'burger', quantity: 1 }],
      },
      guestKey,
    );
    assert.ok(guest.id);
    const guestReceipt = await db.query<{ receipt: { id: string; customer_name: string } }>(
      'SELECT osb.order_confirmation($1) AS receipt',
      [guestKey],
    );
    assert.equal(guestReceipt.rows[0].receipt.id, guest.id);
    assert.equal(guestReceipt.rows[0].receipt.customer_name, 'Guest');
    assert.equal((await db.query('SELECT * FROM osb.orders')).rows.length, 0);
    await assert.rejects(
      place({ ...payload, customer: { name: 'Guest', phone: '22999999999' } }),
      /AUTH_REQUIRED/,
    );
    const delivery = {
      fulfillment: 'delivery',
      deliveryAreaId: 'centro',
      address,
      customer: { name: 'Guest', phone: '22999999999' },
      payment: { method: 'cash', changeFor: 2500 },
      items: [{ productId: 'burger', quantity: 1 }],
      deliveryFee: 0,
      total: 0,
    };
    assert.equal((await place(delivery)).total_cents, 2500);
    const deliveryKey = randomUUID();
    const firstDelivery = await place(delivery, deliveryKey);
    assert.equal((await place(delivery, deliveryKey)).id, firstDelivery.id);
    await assert.rejects(
      place({ ...delivery, payment: { method: 'at-store' } }),
      /INVALID_PAYMENT/,
    );
    await assert.rejects(
      place({ ...delivery, payment: { method: 'credit-card', brand: 'Unknown' } }),
      /INVALID_PAYMENT/,
    );
    await assert.rejects(
      place({ ...delivery, customer: { name: 'A', phone: '123' } }),
      /INVALID_CUSTOMER/,
    );
    await assert.rejects(
      place({ ...delivery, items: [{ productId: 'burger', quantity: 0 }] }),
      /INVALID_QUANTITY/,
    );
    await assert.rejects(
      place({ ...delivery, payment: { method: 'cash', changeFor: 2000 } }),
      /INVALID_CHANGE/,
    );
    await assert.rejects(place({ ...delivery, deliveryAreaId: 'unknown' }), /INVALID_DELIVERY/);
    await db.exec("SELECT set_config('osb.user_id','new-customer',false)");
    await assert.rejects(
      db.query('SELECT osb.save_profile($1,$2,$3,false,false)', [
        'New Customer',
        '22999999999',
        '2000-01-01',
      ]),
      /TERMS_REQUIRED/,
    );
    await db.query('SELECT osb.save_profile($1,$2,$3,false,true)', [
      'New Customer',
      '22999999999',
      '2000-01-01',
    ]);
    assert.equal((await db.query('SELECT * FROM osb.profiles')).rows.length, 1);
    const repeatKey = randomUUID();
    const beforeClosing = await place({ ...payload, couponCode: undefined }, repeatKey);
    await db.exec(
      'RESET ROLE; UPDATE osb.store_settings SET accepting_orders=false; SET ROLE osb_api',
    );
    await assert.rejects(place({ ...payload, couponCode: undefined }), /STORE_CLOSED/);
    assert.equal(
      (await place({ ...payload, couponCode: undefined }, repeatKey)).id,
      beforeClosing.id,
    );
  } finally {
    await db.close();
  }
});
