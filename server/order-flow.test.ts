/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { neonConfig } from '@neondatabase/serverless';
import products from '../api/products.ts';
import store from '../api/store.ts';
import checkout from '../api/checkout.ts';
import confirmation from '../api/order-confirmation.ts';
import account from '../api/account.ts';
import addresses from '../api/addresses.ts';
import orders from '../api/orders.ts';
import { getProducts } from '../src/services/catalog-service.ts';
import { getStore } from '../src/services/store-service.ts';
import { createProfile, getProfile } from '../src/services/account-service.ts';
import { getAddresses, saveAddress } from '../src/services/address-service.ts';
import { getOrders } from '../src/services/orders-service.ts';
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
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

test('pedido integrado: catálogo → carrinho → API real → banco → confirmação', async (t) => {
  const db = new PGlite();
  await db.waitReady;
  const previousFetch = globalThis.fetch;
  const previousTransport = neonConfig.fetchFunction;
  const previousUrl = process.env.DATABASE_URL;
  const previousAuthEnv = ['AUTH_JWKS_URL', 'AUTH_ISSUER', 'AUTH_AUDIENCE'].map(
    (key) => process.env[key],
  );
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
      '006-catalog-presentation.sql',
      '007-promotion-rules.sql',
      '008-loyalty-redemption.sql',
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
    process.env.AUTH_JWKS_URL = 'https://auth.test/.well-known/jwks.json';
    process.env.AUTH_ISSUER = 'https://auth.test';
    process.env.AUTH_AUDIENCE = 'osb';
    const { privateKey, publicKey } = await generateKeyPair('ES256');
    const jwk = { ...(await exportJWK(publicKey)), kid: 'order-flow', alg: 'ES256' };
    const issueToken = (userId: string, expiration = '5m') =>
      new SignJWT({})
        .setProtectedHeader({ alg: 'ES256', kid: 'order-flow' })
        .setSubject(userId)
        .setIssuedAt()
        .setIssuer('https://auth.test')
        .setAudience('osb')
        .setExpirationTime(expiration)
        .sign(privateKey);
    // Substitui apenas o transporte HTTP do Neon. As rotas, consultas, permissões,
    // transações e funções SQL originais são executadas no banco local.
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
      ['/api/account', account],
      ['/api/addresses', addresses],
      ['/api/orders', orders],
    ]);
    globalThis.fetch = async (url, init) => {
      const path = String(url);
      if (path === process.env.AUTH_JWKS_URL) return Response.json({ keys: [jwk] });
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
    await t.test(
      'promoção: mesmo carrinho, preço autoritativo e modalidade no servidor',
      async () => {
        await db.exec(`
        INSERT INTO osb.categories(id,name) VALUES ('promotions','Promoções');
        INSERT INTO osb.products(id,category_id,name,price_cents)
        VALUES ('promo_2','promotions','Super Combo',3500);
      `);
        const promo = (await getProducts()).find((item) => item.id === 'promo_2');
        assert.ok(promo);
        addCartItem(
          createCustomizedItem(
            promo,
            { groups: {}, addOns: [], notes: '', quantity: 1 },
            'promotion-test',
          ),
        );
        const item = readCart().items[0];
        assert.equal(item.productId, 'promo_2');
        assert.equal(item.basePrice, 3500);
        const input = {
          fulfillment: 'pickup',
          payment: { method: 'at-store' },
          customer: { name: 'Cliente Teste', phone: '22999999999' },
          items: [{ productId: item.productId, quantity: 2, price: 1, selectionIds: [] }],
          total: 1,
        };
        const result = await submitCheckout(input);
        assert.equal(result.total_cents, 7000);
        const receipt = await loadConfirmation();
        assert.equal(receipt?.total_cents, 7000);
        assert.equal(receipt?.data.items[0].name, 'Super Combo');
        assert.equal(receipt?.data.items[0].quantity, 2);
        const before = (await db.query('SELECT id FROM osb.orders')).rows.length;
        const invalid = await checkout.fetch(
          new Request('http://test.local/api/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              requestKey: crypto.randomUUID(),
              order: { ...input, fulfillment: 'local' },
            }),
          }),
        );
        assert.equal(invalid.status, 400);
        assert.match((await invalid.json()).error.message, /modalidade escolhida/);
        assert.equal((await db.query('SELECT id FROM osb.orders')).rows.length, before);
        await db.exec("UPDATE osb.products SET available=false WHERE id='promo_2'");
        const unavailable = await checkout.fetch(
          new Request('http://test.local/api/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requestKey: crypto.randomUUID(), order: input }),
          }),
        );
        assert.equal(unavailable.status, 400);
        removeCartItem(item.id);
        await db.exec(
          "DELETE FROM osb.order_events; DELETE FROM osb.order_items; DELETE FROM osb.orders; DELETE FROM osb.products WHERE id='promo_2'; DELETE FROM osb.categories WHERE id='promotions';",
        );
      },
    );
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
    await t.test(
      'cliente autenticado: perfil, endereço salvo, sessão expirada e histórico',
      async () => {
        const token = await issueToken('customer-1');
        assert.equal(await getProfile(token), null);
        await createProfile(token, {
          name: 'Cliente Autenticado',
          phone: '22999999999',
          birthDate: '1990-01-01',
          marketing: false,
          acceptTerms: true,
        });
        await saveAddress(
          token,
          {
            recipient: 'Cliente Autenticado',
            postalCode: address.postalCode,
            street: address.street,
            number: address.number,
            neighborhood: address.neighborhood,
            city: address.city,
            state: address.state,
          },
          { isPrimary: true },
        );
        const [savedAddress] = await getAddresses(token);
        assert.ok(savedAddress);
        assert.equal(savedAddress.data.street, address.street);
        const selectedAddress = { ...savedAddress.data, id: savedAddress.id };
        saveFulfillment({ modality: 'delivery', address: selectedAddress });
        const order = payload();
        const before = await count();

        await assert.rejects(submitCheckout(order, await issueToken('customer-1', '-1s')), {
          code: 'UNAUTHORIZED',
          status: 401,
        });
        assert.equal(await count(), before);

        const result = await submitCheckout(order, async () => token);
        const receipt = await loadConfirmation(async () => token);
        assert.equal(receipt?.id, result.id);
        assert.equal(receipt?.customer_name, 'Cliente Autenticado');
        assert.deepEqual(receipt?.address_snapshot, selectedAddress);

        const customerOrders = await getOrders(token);
        assert.ok(customerOrders.some((entry) => entry.id === result.id));
        assert.deepEqual(await getOrders(await issueToken('customer-2')), []);
        assert.deepEqual(await getAddresses(await issueToken('customer-2')), []);

        await db.query("SELECT osb.set_order_status($1,'preparing','operator')", [result.id]);
        await db.query("SELECT osb.set_order_status($1,'completed','operator')", [result.id]);
        await db.exec(
          "INSERT INTO osb.rewards(id,name,required_points) VALUES ('qa-gift','Prêmio de teste',1),('qa-expensive','Prêmio caro',999999)",
        );
        await assert.rejects(submitCheckout({ ...order, rewardId: 'qa-expensive' }, token), {
          code: 'INVALID_INPUT',
          status: 400,
          message:
            'Seu saldo de pontos não é suficiente para este prêmio. Escolha outro prêmio ou remova o resgate.',
        });
        const rewarded = await submitCheckout({ ...order, rewardId: 'qa-gift' }, token);
        assert.deepEqual((await loadConfirmation(token))?.data.reward, {
          id: 'qa-gift',
          name: 'Prêmio de teste',
          requiredPoints: 1,
        });
        assert.equal(
          (await getOrders(token)).find((entry) => entry.id === rewarded.id)?.reward?.name,
          'Prêmio de teste',
        );
        await db.query("SELECT osb.set_order_status($1,'cancelled','operator')", [rewarded.id]);
        assert.equal((await loadConfirmation(token))?.status, 'cancelled');
        assert.equal(
          (
            await db.query<{ points: number }>(
              "SELECT points FROM osb.loyalty_ledger WHERE order_id=$1 AND reason='redemption-cancelled'",
              [rewarded.id],
            )
          ).rows[0].points,
          1,
        );
      },
    );
  } finally {
    globalThis.fetch = previousFetch;
    neonConfig.fetchFunction = previousTransport;
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
    ['AUTH_JWKS_URL', 'AUTH_ISSUER', 'AUTH_AUDIENCE'].forEach((key, index) => {
      if (previousAuthEnv[index] === undefined) delete process.env[key];
      else process.env[key] = previousAuthEnv[index];
    });
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
    await db.close();
  }
});
