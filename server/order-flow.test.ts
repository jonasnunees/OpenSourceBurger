import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { neonConfig } from '@neondatabase/serverless';
import products from '../api/products.ts';
import store from '../api/store.ts';
import checkout from '../api/checkout.ts';
import confirmation from '../api/order-confirmation.ts';
import { getProducts } from '../src/services/catalog-service.ts';
import { getStore } from '../src/services/store-service.ts';
import {
  addCartItem,
  readCart,
  updateCartItem,
  replaceCartItem,
  removeCartItem,
} from '../src/services/cart-service.ts';
import { saveGuest, readGuest } from '../src/services/guest-service.ts';
import {
  saveFulfillment,
  readFulfillment,
  evaluateFulfillment,
  deliveryArea,
} from '../src/services/fulfillment-service.ts';
import { submitCheckout, loadConfirmation } from '../src/services/checkout-service.ts';
import { createCustomizedItem } from '../src/utils/product-customization.ts';
import { calculateOrderTotals } from '../src/utils/cart-calculations.ts';

test('pedido integrado: catálogo → carrinho → API real → banco → confirmação', async (t) => {
  const db = new PGlite();
  await db.waitReady;
  const previousFetch = globalThis.fetch;
  const previousTransport = neonConfig.fetchFunction;
  const previousUrl = process.env.DATABASE_URL;
  const descriptors = new Map(
    ['localStorage', 'sessionStorage', 'window'].map((key) => [
      key,
      Object.getOwnPropertyDescriptor(globalThis, key),
    ]),
  );
  const storage = () => {
    const values = new Map<string, string>();
    return {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    };
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage() });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: storage() });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: new EventTarget() });
  let failure: 'before' | 'after' | null = null;
  const keys: string[] = [];
  try {
    for (const file of [
      '001-integration.sql',
      '002-commerce.sql',
      '003-store-contact.sql',
      '004-order-confirmation.sql',
      '005-store-hours-permission.sql',
    ]) {
      await db.exec(await readFile(new URL(`../database/${file}`, import.meta.url), 'utf8'));
    }
    await db.exec(`
      INSERT INTO osb.categories(id,name) VALUES ('burgers','Burgers');
      INSERT INTO osb.products(id,category_id,name,price_cents,add_ons)
        VALUES ('burger','burgers','Burger de teste',2000,'[{"id":"cheese","name":"Queijo","price":250,"available":true}]');
      UPDATE osb.store_settings SET accepting_orders=true;
      INSERT INTO osb.opening_hours SELECT i,'00:00','23:59:59',true FROM generate_series(0,6) i;
      INSERT INTO osb.delivery_areas(id,neighborhood,city,state,fee_cents) VALUES ('centro','Centro','São Pedro da Aldeia','RJ',500);
    `);
    process.env.DATABASE_URL = 'postgresql://osb_api:test@local.neon.tech/test?sslmode=require';
    // Replace only the Neon HTTP transport. Production routes, queries, roles,
    // transactions and SQL functions run unchanged against the local database.
    neonConfig.fetchFunction = async (_url: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        queries?: { query: string; params: unknown[] }[];
        query: string;
        params: unknown[];
      };
      try {
        const results = await db.transaction(async (tx) => {
          await tx.exec('SET LOCAL ROLE osb_api');
          const output = [];
          for (const query of body.queries ?? [body]) {
            const result = await tx.query<Record<string, unknown>>(query.query, query.params);
            const fields = result.fields.map((field) => ({
              name: field.name,
              dataTypeID: field.dataTypeID,
            }));
            const rows = result.rows.map((row) =>
              fields.map((field) => {
                const value = row[field.name];
                if (value === null) return null;
                if (field.dataTypeID === 114 || field.dataTypeID === 3802)
                  return JSON.stringify(value);
                if (Array.isArray(value))
                  return `{${value.map((item) => JSON.stringify(item)).join(',')}}`;
                if (value instanceof Date) return value.toISOString();
                if (typeof value === 'boolean') return value ? 't' : 'f';
                return String(value);
              }),
            );
            output.push({ fields, rows });
          }
          return output;
        });
        return Response.json(body.queries ? { results } : results[0]);
      } catch (error) {
        return Response.json(
          { message: (error as Error).message, code: (error as { code: string }).code },
          { status: 400 },
        );
      }
    };
    const routes = new Map([
      ['/api/products', products],
      ['/api/store', store],
      ['/api/checkout', checkout],
      ['/api/order-confirmation', confirmation],
    ]);
    globalThis.fetch = async (url, init) => {
      const path = String(url);
      const route = routes.get(path);
      assert.ok(route, `Rota inesperada: ${path}`);
      if (path === '/api/checkout') {
        keys.push(JSON.parse(String(init?.body)).requestKey);
        if (failure === 'before') {
          failure = null;
          throw new TypeError('Offline');
        }
      }
      const response = await route.fetch(new Request(`http://test.local${path}`, init));
      if (path === '/api/checkout' && failure === 'after') {
        failure = null;
        assert.equal(response.status, 200);
        throw new TypeError('Resposta perdida');
      }
      return response;
    };
    const catalog = await getProducts();
    const settings = await getStore();
    assert.equal(catalog.length, 1);
    const product = catalog[0];
    const address = {
      id: 'test',
      recipient: 'Cliente Teste',
      postalCode: '28940000',
      street: 'Rua Teste',
      number: '10',
      neighborhood: 'Centro',
      city: 'São Pedro da Aldeia',
      state: 'RJ',
    };
    saveGuest({ name: 'Cliente Teste', phone: '(22) 99999-9999' });
    const payload = () => {
      const selected = readFulfillment();
      return {
        fulfillment: selected.modality,
        customer: readGuest(),
        payment: { method: selected.modality === 'delivery' ? 'pix' : 'at-store' },
        ...(selected.modality === 'delivery'
          ? {
              address: selected.address,
              deliveryAreaId: deliveryArea(settings, selected.address)?.id,
            }
          : {}),
        notes: 'Pedido de teste',
        items: readCart().items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          selectionIds: item.selections.map((option) => option.id),
          notes: item.notes,
        })),
      };
    };
    const count = async () =>
      (await db.query<{ count: number }>('SELECT count(*)::integer AS count FROM osb.orders'))
        .rows[0].count;
    await t.test('retirada simples, edição e remoção persistidas e confirmação', async () => {
      const simple = createCustomizedItem(
        product,
        { groups: {}, addOns: [], notes: '', quantity: 1 },
        'simple',
      );
      addCartItem(simple);
      addCartItem({ ...simple, id: 'removed' });
      updateCartItem('simple', { quantity: 2, notes: 'Sem cebola' });
      removeCartItem('removed');
      assert.equal(readCart().items.length, 1);
      saveFulfillment({ modality: 'pickup', address: null });
      assert.equal(evaluateFulfillment(settings, readFulfillment()).ready, true);
      const result = await submitCheckout(payload());
      assert.equal(result.total_cents, calculateOrderTotals(readCart().items).total);
      const receipt = await loadConfirmation();
      assert.equal(receipt?.id, result.id);
      assert.equal(receipt?.fulfillment, 'pickup');
      assert.equal(receipt?.data.items[0].quantity, 2);
      assert.equal(receipt?.data.items[0].notes, 'Sem cebola');
      assert.equal(receipt?.address_snapshot, null);
      removeCartItem('simple');
    });
    await t.test('entrega personalizada: adicional, endereço, taxa e registro', async () => {
      addCartItem(
        createCustomizedItem(product, { groups: {}, addOns: [], notes: '', quantity: 1 }, 'custom'),
      );
      replaceCartItem(
        createCustomizedItem(
          product,
          { groups: {}, addOns: ['cheese'], notes: 'Bem passado', quantity: 2 },
          'custom',
        ),
      );
      saveFulfillment({ modality: 'delivery', address });
      const fulfillment = evaluateFulfillment(settings, readFulfillment());
      assert.equal(fulfillment.ready, true);
      const result = await submitCheckout(payload());
      assert.equal(
        result.total_cents,
        calculateOrderTotals(readCart().items, fulfillment.fee).total,
      );
      assert.equal(result.total_cents, 5000);
      const receipt = await loadConfirmation();
      assert.equal(receipt?.id, result.id);
      assert.deepEqual(receipt?.address_snapshot, address);
      assert.deepEqual(receipt?.payment, { method: 'pix' });
      assert.equal(receipt?.data.items[0].unitPrice, 2250);
      assert.equal(receipt?.data.items[0].selections[0].name, 'Queijo');
      const rows = await db.query<{ quantity: number; unit_price_cents: number; notes: string }>(
        'SELECT quantity,unit_price_cents,notes FROM osb.order_items WHERE order_id=$1',
        [result.id],
      );
      assert.deepEqual(rows.rows, [{ quantity: 2, unit_price_cents: 2250, notes: 'Bem passado' }]);
      assert.equal(await count(), 2);
    });
    await t.test(
      'fora da área: bloqueio no cliente e rejeição no backend sem gravação',
      async () => {
        saveFulfillment({
          modality: 'delivery',
          address: { ...address, neighborhood: 'Não atendido' },
        });
        assert.match(evaluateFulfillment(settings, readFulfillment()).error, /fora da área/);
        await assert.rejects(submitCheckout({ ...payload(), deliveryAreaId: 'centro' }), {
          status: 400,
        });
        assert.equal(await count(), 2);
        saveFulfillment({ modality: 'delivery', address });
      },
    );
    for (const mode of ['before', 'after'] as const) {
      await t.test(
        `falha ${mode === 'before' ? 'antes do envio' : 'após gravar'}: repetição sem duplicar`,
        async () => {
          const before = await count();
          failure = mode;
          const order = payload();
          await assert.rejects(submitCheckout(order), /conexão/);
          assert.equal(await count(), before + (mode === 'after' ? 1 : 0));
          await assert.rejects(submitCheckout({ ...order, notes: 'Alterado' }), /sem confirmação/);
          const result = await submitCheckout(order);
          assert.equal(keys.at(-1), keys.at(-2));
          assert.equal(await count(), before + 1);
          assert.equal((await loadConfirmation())?.id, result.id);
          const events = await db.query('SELECT * FROM osb.order_events WHERE order_id=$1', [
            result.id,
          ]);
          assert.equal(events.rows.length, 1);
        },
      );
    }
  } finally {
    globalThis.fetch = previousFetch;
    neonConfig.fetchFunction = previousTransport;
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
    await db.close();
  }
});
