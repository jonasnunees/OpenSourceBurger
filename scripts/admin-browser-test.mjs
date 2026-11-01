/**
 * Verificações da aplicação no navegador por meio do Playwright.
 * O programa reproduz ações do usuário e confere os resultados; falhas interrompem a execução.
 */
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

// Nenhum arquivo de ambiente é carregado. As solicitações à API usam um banco PGlite descartável.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.AUTH_TEST_PLAYWRIGHT || 'playwright');
const base = process.env.MIGRATION_TEST_URL || 'http://127.0.0.1:4174/base.html';
assert.equal(new URL(base).hostname, '127.0.0.1', 'Only loopback test servers are allowed');
const output = resolve(process.env.MIGRATION_TEST_OUTPUT || 'tmp/audit/admin');
await mkdir(output, { recursive: true });
const results = [];
const requests = [];
const errors = [];
let completed = false;
const db = new PGlite();
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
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
const built = createServer((req, res) => void serveFiles(req, res, resolve('dist')));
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
    'admin',
    'staff-login',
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

  const { scryptSync } = await import('node:crypto');
  process.env.STAFF_SESSION_SECRET = 'synthetic-test-secret-with-at-least-32-characters';
  process.env.STAFF_ADMIN_PASSWORD_HASH =
    'salt:' + scryptSync('test-admin', 'salt', 64).toString('hex');
  process.env.STAFF_EMPLOYEE_PASSWORD_HASH =
    'salt:' + scryptSync('test-worker', 'salt', 64).toString('hex');
  const ctx = await context(false);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + '#/administracao');
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [800, 360],
    [844, 390],
    [768, 360],
    [1024, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.getByRole('heading', { name: 'Entrar na administração' }).waitFor();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    );
    const submit = page.getByRole('button', { name: 'Entrar', exact: true });
    await submit.scrollIntoViewIfNeeded();
    assert.ok((await submit.boundingBox()).height >= 44);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Mostrar senha', exact: true }).click();
  assert.equal(await page.getByLabel('Senha', { exact: true }).getAttribute('type'), 'text');
  await page.getByRole('button', { name: 'Ocultar senha', exact: true }).click();
  await page.screenshot({ path: resolve(output, 'login.png'), fullPage: true });
  const loginAccessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  assert.deepEqual(
    loginAccessibility.violations.map((v) => v.id),
    [],
  );
  await page.getByLabel('Usuário', { exact: true }).fill('admin');
  await page.getByLabel('Senha', { exact: true }).fill('test-admin');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.getByRole('button', { name: 'Dashboard', exact: true }).waitFor();
  await db.exec(
    `INSERT INTO osb.orders(id,code,data,status,fulfillment,subtotal_cents,discount_cents,delivery_fee_cents,total_cents,payment) VALUES ('00000000-0000-4000-8000-000000000002','QA','{"items":[]}','pending','pickup',1000,0,0,1000,'{"method":"pix"}')`,
  );
  await page.getByRole('button', { name: 'Atualizar', exact: true }).click();
  await page.getByRole('button', { name: 'Concluir', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(
    (
      await db.query(
        "SELECT status FROM osb.orders WHERE id='00000000-0000-4000-8000-000000000002'",
      )
    ).rows[0].status,
    'completed',
  );

  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [800, 360],
    [844, 390],
    [768, 360],
    [1024, 390],
  ]) {
    await page.setViewportSize({ width, height });
    for (const tab of ['Pedidos', 'Dashboard', 'Cupons', 'Cardápio', 'Equipe', 'Histórico']) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      await page.waitForTimeout(180);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
        `${tab} ${width}x${height}`,
      );
      results.push({ tab, width, height });
    }
  }
  await page.getByRole('button', { name: 'Cardápio', exact: true }).click();
  const search = page.getByRole('searchbox', { name: 'Buscar produto', exact: true });
  await search.fill('BURGER DE TESTE');
  await page.getByRole('heading', { name: 'Burger de teste', exact: true }).waitFor();
  assert.equal(await page.locator('.admin-product-category article').count(), 1);
  await page.getByLabel('Categoria', { exact: true }).selectOption('burgers');
  await page.getByRole('button', { name: 'Marcar esgotado: Burger de teste', exact: true }).click();
  await page.getByRole('button', { name: 'Disponibilizar: Burger de teste', exact: true }).waitFor();
  assert.equal(await search.inputValue(), 'BURGER DE TESTE');
  await search.fill('produto inexistente');
  await page.getByRole('heading', { name: 'Nenhum produto encontrado' }).waitFor();
  await page.getByRole('button', { name: 'Limpar filtros', exact: true }).click();
  await search.fill('acai');
  await page.getByRole('heading', { name: 'Açaí', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Limpar filtros', exact: true }).click();
  await page.screenshot({ path: resolve(output, 'cardapio-categorias.png'), fullPage: true });
  await page.getByRole('button', { name: 'Cupons', exact: true }).click();
  await page.getByRole('button', { name: 'Criar cupom de 24 horas', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(
    await page
      .getByRole('button', { name: 'Criar cupom de 24 horas', exact: true })
      .evaluate((e) => e === document.activeElement),
    true,
  );
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: resolve(output, 'dashboard.png'), fullPage: true });
  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  assert.deepEqual(
    accessibility.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })),
    [],
  );
  await page.getByRole('button', { name: 'Sair da administração', exact: true }).click();
  await page.getByLabel('Usuário', { exact: true }).fill('funcionario');
  await page.getByLabel('Senha', { exact: true }).fill('test-worker');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.getByText('Funcionário · operação de pedidos').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Dashboard', exact: true }).count(), 0);
  await db.exec("DELETE FROM osb.staff WHERE user_id='portfolio-employee'");
  await page.getByRole('button', { name: 'Atualizar', exact: true }).click();
  await page.getByRole('alert').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Pedidos', exact: true }).count(), 0);
  assert.deepEqual(errors, []);
  completed = true;
  console.log(JSON.stringify({ completed, cases: results.length, errors }));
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
  await new Promise((done) => built.close(done));
  await db.close();
}
