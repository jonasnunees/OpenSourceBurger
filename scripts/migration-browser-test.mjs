import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { neonConfig } from '@neondatabase/serverless';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { ROUTES, LEGACY_ROUTES } from '../src/app/routes.ts';
import { seedDatabase } from '../server/migrations.ts';
import AxeBuilder from '@axe-core/playwright';

// No environment file is loaded. All API requests execute against disposable PGlite.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.AUTH_TEST_PLAYWRIGHT || 'playwright');
const base = process.env.MIGRATION_TEST_URL || 'http://127.0.0.1:4174/base.html';
assert.equal(new URL(base).hostname, '127.0.0.1', 'Only loopback test servers are allowed');
const output = resolve(process.env.MIGRATION_TEST_OUTPUT || 'docs/evidencias-migracao');
await mkdir(output, { recursive: true });
const results = [];
const requests = [];
const errors = [];
let completed = false;
const db = new PGlite();
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
const root = resolve('.');
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};
async function serveFiles(req, res, directory) {
  const file = resolve(directory, '.' + new URL(req.url, 'http://localhost').pathname);
  if (!file.startsWith(directory + sep)) {
    res.writeHead(403).end();
    return;
  }
  try {
    res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
}
const legacy = createServer((req, res) => void serveFiles(req, res, root));
const built = createServer((req, res) => void serveFiles(req, res, resolve('dist')));
await new Promise((done) => legacy.listen(4175, '127.0.0.1', done));
await new Promise((done) => built.listen(4176, '127.0.0.1', done));
const nativeFetch = globalThis.fetch;
try {
  for (const file of (await readdir('database')).filter((name) => name.endsWith('.sql')).sort())
    await db.exec(await readFile(resolve('database', file), 'utf8'));
  await seedDatabase(db, JSON.parse(await readFile('database/seed.json', 'utf8')));
  await db.exec(`
    INSERT INTO osb.categories(id,name,position) VALUES ('burgers','Burgers',999);
    INSERT INTO osb.products(id,category_id,name,price_cents,add_ons,customizable)
      VALUES ('burger','burgers','Burger de teste',2000,'[{"id":"cheese","name":"Queijo","price":250,"available":true}]',true);
    UPDATE osb.store_settings SET accepting_orders=true;
    UPDATE osb.opening_hours SET opens_at='00:00',closes_at='23:59:59',enabled=true;
    INSERT INTO osb.delivery_areas(id,neighborhood,city,state,fee_cents) VALUES ('centro','Centro','São Pedro da Aldeia','RJ',500) ON CONFLICT (id) DO UPDATE SET fee_cents=500;
    INSERT INTO osb.profiles(id,name,phone) VALUES ('qa','Cliente Sintético','22999999999');
    INSERT INTO osb.coupons(code,kind,amount,expires_at) VALUES ('TESTE10','percent',10,now()+interval '1 day'),('TESTE11','percent',10,now()+interval '1 day');
  `);
  process.env.DATABASE_URL = 'postgresql://osb_api:test@local.neon.tech/test?sslmode=require';
  process.env.AUTH_JWKS_URL = 'https://auth.test/jwks';
  process.env.AUTH_ISSUER = 'https://auth.test';
  process.env.AUTH_AUDIENCE = 'osb';
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'qa', alg: 'ES256' };
  const jwt = await new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: 'qa' })
    .setSubject('qa')
    .setIssuedAt()
    .setIssuer('https://auth.test')
    .setAudience('osb')
    .setExpirationTime('2h')
    .sign(privateKey);
  globalThis.fetch = async (url) => {
    assert.equal(String(url), process.env.AUTH_JWKS_URL, 'Unexpected external server request');
    return Response.json({ keys: [jwk] });
  };
  neonConfig.fetchFunction = async (_url, init) => {
    const body = JSON.parse(String(init.body));
    try {
      const results = await db.transaction(async (tx) => {
        await tx.exec('SET LOCAL ROLE osb_api');
        const output = [];
        for (const query of body.queries ?? [body]) {
          const result = await tx.query(query.query, query.params);
          const fields = result.fields.map(({ name, dataTypeID }) => ({ name, dataTypeID }));
          output.push({
            fields,
            rows: result.rows.map((row) =>
              fields.map((field) => {
                const value = row[field.name];
                if (value === null) return null;
                if ([114, 3802].includes(field.dataTypeID)) return JSON.stringify(value);
                if (Array.isArray(value))
                  return `{${value.map((item) => JSON.stringify(item)).join(',')}}`;
                if (value instanceof Date) return value.toISOString();
                if (typeof value === 'boolean') return value ? 't' : 'f';
                return String(value);
              }),
            ),
          });
        }
        return output;
      });
      return Response.json(body.queries ? { results } : results[0]);
    } catch (error) {
      return Response.json({ message: error.message, code: error.code }, { status: 400 });
    }
  };
  const handlers = new Map();
  for (const name of [
    'products',
    'store',
    'checkout',
    'order-confirmation',
    'account',
    'addresses',
    'orders',
    'coupons',
    'loyalty',
    'reviews',
  ])
    handlers.set('/api/' + name, (await import('../api/' + name + '.ts')).default);
  async function context(customer = false) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    await ctx.route('**/*', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.hostname !== '127.0.0.1') {
        await route.abort();
        return;
      }
      if (url.pathname === '/src/services/auth-service.ts') {
        await route.fulfill({
          contentType: 'text/javascript',
          body: `let session=${customer ? JSON.stringify({ userId: 'qa', name: 'Cliente Sintético', email: 'qa@example.com', expiresAt: Date.now() + 7200000 }) : 'null'};export async function getSession(){return session}export const readSession=getSession;export async function getAuthToken(){return ${JSON.stringify(jwt)}}export async function logout(){session=null}export async function login(){throw Error('Login hospedado fora deste teste')}export const register=login;export async function recoverPassword(){throw Error('Email hospedado fora deste teste')}export const resetPassword=recoverPassword;export function sessionErrors(){return {name:'',email:'',password:'',confirmPassword:''}}`,
        });
        return;
      }
      if (handlers.has(url.pathname)) {
        const response = await handlers.get(url.pathname).fetch(
          new Request(url, {
            method: request.method(),
            headers: request.headers(),
            ...(request.method() !== 'GET' ? { body: request.postData() } : {}),
          }),
        );
        const body = await response.text();
        requests.push({
          path: url.pathname,
          method: request.method(),
          status: response.status,
          response: JSON.parse(body),
        });
        await route.fulfill({
          status: response.status,
          headers: Object.fromEntries(response.headers),
          body,
        });
        return;
      }
      await route.continue();
    });
    return ctx;
  }
  const ctx = await context(true);
  let page = await ctx.newPage();
  const authenticatedPage = page;
  const anonymous = await context(false);
  const anonymousPage = await anonymous.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  async function go(path) {
    await page.goto(base + '#' + path);
    await page.locator('main').waitFor();
    await page.waitForTimeout(220);
  }
  const sizes = [
    [360, 800],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [800, 360],
    [844, 390],
    [768, 360],
    [1024, 390],
  ];
  for (const [width, height] of process.env.MIGRATION_TEST_MODE === 'flows' ? [] : sizes) {
    await page.setViewportSize({ width, height });
    for (const route of ROUTES) {
      page = ['/login', '/cadastro', '/recuperar-senha', '/redefinir-senha'].includes(route.path)
        ? anonymousPage
        : authenticatedPage;
      await page.setViewportSize({ width, height });
      const path = route.path === '/personalizar' ? '/personalizar?id=burger' : route.path;
      await go(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      results.push({
        criterion: 'C01/C02',
        route: path,
        width,
        height,
        overflow,
        title: await page.title(),
        h1: await page.locator('h1').count(),
        actualUrl: page.url(),
      });
      if (width === 360) {
        const accessibility = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        results.push({
          criterion: 'WCAG',
          route: path,
          violations: accessibility.violations.map(({ id, impact, nodes }) => ({
            id,
            impact,
            targets: nodes.map(({ target }) => target),
          })),
        });
      }
      if ([360, 1024].includes(width))
        await page.screenshot({
          path: resolve(output, `react-${route.path.slice(1) || 'home'}-${width}.png`),
          fullPage: true,
        });
    }
  }
  // Original HTML is served without compatibility redirects. External services are blocked.
  const old = await ctx.newPage();
  for (const [width, height] of process.env.MIGRATION_TEST_MODE === 'flows'
    ? []
    : [
        [360, 800],
        [1024, 768],
      ]) {
    await old.setViewportSize({ width, height });
    for (const [name, path] of Object.entries(LEGACY_ROUTES).filter(
      ([name]) => !['carrinho', 'modalidade'].includes(name),
    )) {
      const url = `http://127.0.0.1:4175/${name === 'index' ? 'index.html' : 'src/pages/' + name + '.html'}`;
      await old.goto(url);
      await old.waitForTimeout(120);
      await old.screenshot({
        path: resolve(output, `legado-${path.slice(1) || 'home'}-${width}.png`),
        fullPage: true,
      });
      results.push({
        criterion: 'C01-reference',
        route: path,
        width,
        url: old.url(),
        externalServices: 'blocked',
        overflow: await old.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      });
    }
  }
  await old.close();
  page = authenticatedPage;
  await page.setViewportSize({ width: 390, height: 844 });
  await go('/');
  const menu = page.getByRole('button', { name: 'Abrir menu', exact: true });
  await menu.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').waitFor();
  assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.evaluate(() => !!document.activeElement.closest('dialog')), true);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.body.style.overflow !== 'hidden');
  assert.equal(await menu.evaluate((el) => el === document.activeElement), true);
  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [800, 360],
    [1024, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await menu.click();
    const drawer = page.getByRole('dialog');
    await drawer.waitFor();
    const close = drawer.getByRole('button', { name: 'Fechar menu', exact: true });
    assert.equal(await close.isVisible(), true);
    const bounds = await close.boundingBox();
    assert.ok(bounds.width >= 44 && bounds.height >= 44);
    for (let tab = 0; tab < 18; tab++) {
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => !!document.activeElement.closest('dialog')), true);
    }
    await page.touchscreen.tap(width - 2, Math.min(height - 2, 100));
    await drawer.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.body.style.overflow !== 'hidden');
    assert.equal(await menu.evaluate((el) => el === document.activeElement), true);
    assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('main a[href="#/cardapio"]').first().click();
  await page.waitForURL('**#/cardapio');
  await page.goBack();
  await page.waitForURL('**#/');
  await page.goForward();
  await page.waitForURL('**#/cardapio');
  results.push({
    criterion: 'C03',
    scenario:
      'menu Enter/Shift+Tab/Tab/Escape/backdrop touch/visible 44px close/return focus/scroll lock; browser back/forward',
    passed: true,
  });
  for (const customer of [false, true]) {
    for (const mode of ['pickup', 'delivery']) {
      const purchase = await context(customer);
      const p = await purchase.newPage();
      p.on('pageerror', (error) => errors.push(error.message));
      await p.goto(base + '#/cardapio');
      await p.getByLabel('Buscar no cardápio').fill('Burger de teste');
      await p.getByRole('button', { name: 'Adicionar um Burger de teste' }).click();
      const modal = p.getByRole('dialog');
      await modal.waitFor();
      await p.keyboard.press('Escape');
      await modal.waitFor({ state: 'hidden' });
      assert.equal(
        await p
          .getByRole('button', { name: 'Adicionar um Burger de teste' })
          .evaluate((el) => el === document.activeElement),
        true,
      );
      await p.getByRole('button', { name: 'Adicionar um Burger de teste' }).click();
      await modal.getByLabel(/Queijo/).check();
      await modal.getByRole('button', { name: /^Adicionar ·/ }).click();
      await p.goto(base + '#/carrinho');
      await p.getByRole('button', { name: 'Finalizar Pedido', exact: true }).click();
      if (!customer) {
        await p.getByRole('link', { name: 'Continuar como visitante', exact: true }).click();
        await p.getByLabel('Nome', { exact: true }).fill('Visitante Sintético');
        await p.getByLabel('Telefone com DDD', { exact: true }).fill('22999999999');
        await p.getByRole('button', { name: 'Avançar', exact: true }).click();
      }
      await p
        .getByLabel(mode === 'pickup' ? 'Retirar no local' : 'Entrega em domicílio', {
          exact: false,
        })
        .check();
      await p.getByRole('button', { name: 'Avançar', exact: true }).click();
      if (mode === 'delivery') {
        await p.getByLabel('CEP', { exact: true }).fill('28940000');
        await p.getByLabel('Rua', { exact: true }).fill('Rua de Teste');
        await p.getByLabel('Número', { exact: true }).fill('10');
        await p.getByLabel('Área de entrega: bairro, cidade e UF').selectOption('centro');
        await p.getByRole('button', { name: 'Avançar', exact: true }).click();
        await p.getByLabel('Forma de pagamento', { exact: true }).selectOption('pix');
      }
      if (customer) {
        const code = mode === 'pickup' ? 'TESTE10' : 'TESTE11';
        await p.getByLabel('Cupom', { exact: true }).fill(' ' + code.toLowerCase() + ' ');
        await p.getByRole('button', { name: 'Aplicar cupom', exact: true }).click();
        await p.getByRole('button', { name: 'Remover cupom ' + code }).waitFor();
      }
      await p.getByLabel('Observações', { exact: true }).fill('Pedido exclusivamente de teste');
      await p.getByRole('button', { name: 'Finalizar pedido', exact: true }).click();
      await p.waitForURL('**#/pedido-confirmado');
      await p.getByText(/OSB-/).first().waitFor();
      for (const [width, height] of sizes) {
        await p.setViewportSize({ width, height });
        assert.equal(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true,
        );
        const label = await p.locator('.purchase-code > span').evaluate((el) => ({
          height: el.getBoundingClientRect().height,
          font: parseFloat(getComputedStyle(el).fontSize),
        }));
        assert.ok(label.height < label.font * 2, 'Receipt code label must remain on one line');
        await p
          .getByRole('link', { name: 'Fazer outro pedido', exact: true })
          .scrollIntoViewIfNeeded();
      }
      await p.setViewportSize({ width: 390, height: 844 });
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.screenshot({
        path: resolve(output, `compra-${customer ? 'cliente' : 'visitante'}-${mode}.png`),
        fullPage: true,
      });
      const orders = await db.query(
        'SELECT user_id,fulfillment,subtotal_cents,delivery_fee_cents,discount_cents,total_cents,data FROM osb.orders ORDER BY created_at DESC LIMIT 1',
      );
      const saved = orders.rows[0];
      assert.equal(saved.user_id, customer ? 'qa' : null);
      assert.equal(saved.fulfillment, mode);
      assert.equal(saved.subtotal_cents, 2250);
      assert.equal(
        saved.total_cents,
        2250 + (mode === 'delivery' ? 500 : 0) - (customer ? 225 : 0),
      );
      results.push({
        criterion: 'T04/T06/T11–T16/T22',
        customer,
        mode,
        passed: true,
        record: saved,
      });
      if (customer) {
        await p.goto(base + '#/meus-pedidos');
        await p.getByText(/OSB-/).first().waitFor();
        await p.screenshot({ path: resolve(output, `historico-${mode}.png`), fullPage: true });
        results.push({
          criterion: 'T21',
          scenario: 'read persisted customer history',
          passed: true,
        });
      }
      await purchase.close();
    }
  }
  // Controlled loading, failure, retry and empty states through real React UI.
  await page.route('**/api/products', async (route) => {
    await new Promise((done) => setTimeout(done, 800));
    await route.fulfill({
      status: 503,
      json: { error: { code: 'UNAVAILABLE', message: 'Falha sintética' } },
    });
  });
  await go('/cardapio');
  await page.reload();
  await page.getByText('Carregando cardápio…').waitFor();
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).waitFor();
  await page.screenshot({ path: resolve(output, 'cardapio-erro.png'), fullPage: true });
  await page.unroute('**/api/products');
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await page.getByLabel('Buscar no cardápio').waitFor();
  await page.route('**/api/products', (route) => route.fulfill({ json: { data: [] } }));
  await go('/cardapio');
  await page.reload();
  await page.getByText('Cardápio vazio', { exact: true }).waitFor();
  await page.screenshot({ path: resolve(output, 'cardapio-vazio.png'), fullPage: true });
  results.push({ criterion: 'C04/T03', scenario: 'loading/error/retry/empty', passed: true });
  await page.unroute('**/api/products');
  await go('/area-de-entrega');
  const seed = JSON.parse(await readFile('database/seed.json', 'utf8'));
  const areas = page
    .getByRole('list', { name: 'Lista de bairros atendidos e taxas de entrega' })
    .locator('li');
  assert.equal(await areas.count(), 14);
  const expectedAreas = [...seed.deliveryAreas].sort((a, b) =>
    a.neighborhood.localeCompare(b.neighborhood, 'pt-BR'),
  );
  for (let i = 0; i < 14; i++) {
    const text = (await areas.nth(i).textContent()).replace(/\s+/g, ' ');
    assert.ok(text.includes(expectedAreas[i].neighborhood));
    assert.ok(
      text.includes(
        new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
          .format(expectedAreas[i].fee / 100)
          .replace(/\s+/g, ' '),
      ),
    );
  }
  await page.getByLabel('Buscar bairro').fill(' ESTAÇÃO ');
  assert.equal(await areas.count(), 1);
  await page.getByLabel('Buscar bairro').fill('inexistente');
  assert.equal(await areas.count(), 0);
  results.push({
    criterion: 'T25',
    scenario: '14 areas, ordered names and fees from seed; trimmed accented search and no results',
    passed: true,
  });
  const legalReference = await ctx.newPage();
  for (const name of ['termos-de-uso', 'politica-de-privacidade']) {
    await go('/' + name);
    await legalReference.goto('http://127.0.0.1:4175/src/pages/' + name + '.html');
    const blocks = async (p) =>
      (
        await p
          .locator(
            '.legal-article .legal-header p, .legal-body p, .legal-body li, .legal-section__title',
          )
          .allTextContents()
      ).map((text) => text.replace(/\s+/g, ' ').trim());
    assert.deepEqual(await blocks(page), await blocks(legalReference));
    assert.equal(await page.locator('.legal-section').count(), 9);
    results.push({
      criterion: name === 'termos-de-uso' ? 'T26.1' : 'T27.1',
      scenario:
        'all legal paragraphs, lists and section titles identical after whitespace normalization; nine sections',
      passed: true,
    });
  }
  await legalReference.close();
  await ctx.close();
  await anonymous.close();
  assert.equal((await db.query('SELECT count(*)::int AS count FROM osb.orders')).rows[0].count, 4);
  // C05: unmodified production build, guest purchase, real handlers and local SQL.
  const buildContext = await context(false);
  const bp = await buildContext.newPage();
  bp.on('pageerror', (error) => errors.push(error.message));
  const buildBase = 'http://127.0.0.1:4176/base.html';
  for (const [name, path] of Object.entries(LEGACY_ROUTES).filter(
    ([name]) => !['carrinho', 'modalidade'].includes(name),
  )) {
    await bp.goto(
      `http://127.0.0.1:4176/${name === 'index' ? 'index.html' : 'src/pages/' + name + '.html'}`,
    );
    await bp.waitForURL('**/base.html#**');
    assert.equal(
      new URL(bp.url()).hash.split('?')[0],
      '#' + (path === '/personalizar' ? '/personalizar' : path),
    );
  }
  await bp.goto(buildBase + '#/cardapio');
  await bp.getByLabel('Buscar no cardápio').fill('Burger de teste');
  await bp.getByRole('button', { name: 'Adicionar um Burger de teste' }).click();
  await bp
    .getByRole('dialog')
    .getByRole('button', { name: /^Adicionar ·/ })
    .click();
  await bp.goto(buildBase + '#/pedido-visitante');
  await bp.getByLabel('Nome', { exact: true }).fill('Visitante Build');
  await bp.getByLabel('Telefone com DDD', { exact: true }).fill('22999999999');
  await bp.getByRole('button', { name: 'Avançar', exact: true }).click();
  await bp.getByLabel('Retirar no local', { exact: false }).check();
  await bp.getByRole('button', { name: 'Avançar', exact: true }).click();
  await bp.getByRole('button', { name: 'Finalizar pedido', exact: true }).click();
  await bp.waitForURL('**#/pedido-confirmado');
  await bp.getByText(/OSB-/).first().waitFor();
  await bp.reload();
  await bp.getByText(/OSB-/).first().waitFor();
  await bp.screenshot({ path: resolve(output, 'build-confirmacao.png'), fullPage: true });
  assert.equal((await db.query('SELECT count(*)::int AS count FROM osb.orders')).rows[0].count, 5);
  results.push({
    criterion: 'C05',
    scenario: 'production build: 26 compatibility URLs and guest pickup/reload',
    passed: true,
  });
  await buildContext.close();
  // Add 49 history fixtures to the two genuine customer test purchases.
  await db.exec(`INSERT INTO osb.orders(user_id,code,status,fulfillment,payment,data)
    SELECT 'qa','OSB-QA-'||i,'completed',o.fulfillment,o.payment,o.data
    FROM (SELECT * FROM osb.orders WHERE user_id='qa' LIMIT 1) o CROSS JOIN generate_series(1,49) i`);
  const historyContext = await context(true);
  const hp = await historyContext.newPage();
  await hp.goto(base + '#/meus-pedidos');
  await hp.getByRole('button', { name: 'Carregar mais pedidos', exact: true }).waitFor();
  assert.equal(await hp.locator('main ol > li').count(), 50);
  await hp.route('**/api/orders?offset=50', (route) =>
    route.fulfill({
      status: 503,
      json: { error: { code: 'UNAVAILABLE', message: 'Falha sintética' } },
    }),
  );
  await hp.getByRole('button', { name: 'Carregar mais pedidos', exact: true }).click();
  await hp.getByRole('button', { name: 'Tentar carregar mais pedidos' }).waitFor();
  assert.equal(await hp.locator('main ol > li').count(), 50);
  await hp.unroute('**/api/orders?offset=50');
  await hp.getByRole('button', { name: 'Tentar carregar mais pedidos' }).click();
  await hp.waitForFunction(() => document.querySelectorAll('main ol > li').length === 51);
  assert.equal(
    await hp.getByRole('button', { name: 'Carregar mais pedidos', exact: true }).count(),
    0,
  );
  const invalid = await handlers.get('/api/orders').fetch(
    new Request('http://127.0.0.1/api/orders?offset=-1', {
      headers: { Authorization: 'Bearer ' + jwt },
    }),
  );
  assert.equal(invalid.status, 400);
  results.push({
    criterion: 'T21.1',
    scenario:
      '51 orders: first 50, failed next page preserves list, retry adds last order; invalid offset rejected',
    passed: true,
  });
  await hp.screenshot({ path: resolve(output, 'historico-paginado.png'), fullPage: false });
  const reviewed = hp.locator('main ol > li').first();
  const reviewedId = (await reviewed.locator('h2').getAttribute('id')).replace(/^order-/, '');
  await reviewed.getByText('Avaliar pedido', { exact: true }).click();
  await reviewed.getByLabel('Nota do pedido').selectOption('4');
  await reviewed.getByLabel('Comentário (opcional)').fill('Pedido excelente');
  await reviewed.getByRole('button', { name: 'Enviar avaliação', exact: true }).click();
  await reviewed.getByText('Sua avaliação: 4 de 5 estrelas. Obrigado!').waitFor();
  assert.equal(
    (await db.query('SELECT rating FROM osb.reviews WHERE order_id=$1', [reviewedId])).rows[0]
      .rating,
    4,
  );
  await hp.reload();
  await hp
    .locator('main ol > li')
    .filter({ has: hp.locator(`#order-${reviewedId}`) })
    .getByText('Sua avaliação: 4 de 5 estrelas. Obrigado!')
    .waitFor();
  results.push({
    criterion: 'T21-review',
    scenario:
      'completed order: rating and comment persist through the authenticated API, database and reload',
    passed: true,
  });
  await historyContext.close();
  assert.deepEqual(
    results.filter((item) => item.criterion === 'C01/C02' && item.overflow),
    [],
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(
    results.filter((item) => item.criterion === 'WCAG' && item.violations.length),
    [],
  );
  completed = true;
  console.log(
    JSON.stringify(
      {
        completed: true,
        cases: results.length,
        overflows: results.filter((item) => item.overflow),
        orders: 5,
        errors,
      },
      null,
      2,
    ),
  );
} finally {
  await writeFile(
    resolve(
      output,
      process.env.MIGRATION_TEST_MODE === 'flows' ? 'resultados-fluxos.json' : 'resultados.json',
    ),
    JSON.stringify(
      { completed, date: new Date().toISOString(), base, results, requests, errors },
      null,
      2,
    ),
  );
  globalThis.fetch = nativeFetch;
  await browser.close();
  await new Promise((done) => legacy.close(done));
  await new Promise((done) => built.close(done));
  await db.close();
}
