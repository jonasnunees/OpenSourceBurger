/**
 * Verificações da aplicação no navegador por meio do Playwright.
 * O programa reproduz ações do usuário e confere os resultados; falhas interrompem a execução.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.AUTH_TEST_PLAYWRIGHT || 'playwright');
const base = process.env.MIGRATION_TEST_URL || 'http://127.0.0.1:4174/base.html';
assert.equal(new URL(base).hostname, '127.0.0.1');
const address = 'Estr. do Boqueirão, Baleia, São Pedro da Aldeia - RJ';
const { STORE_MAP_URL: mapUrl, STORE_ROUTE_URL: routeUrl } =
  await import('../src/pages/home/store-location.ts');
const data = {
  settings: {
    name: 'Open Source Burger',
    phone: null,
    address,
    timeZone: 'America/Sao_Paulo',
    acceptingOrders: true,
    isOpen: true,
    deliveryMinutes: 30,
    pickupMinutes: 20,
    modalities: ['delivery', 'pickup', 'local'],
  },
  hours: [],
  areas: [],
};
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
const context = await browser.newContext({ hasTouch: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
let state = 'ready';
await page.route('**/api/store', async (route) => {
  if (state === 'loading') return;
  await route.fulfill({
    status: state === 'error' ? 503 : 200,
    contentType: 'application/json',
    body: JSON.stringify({ data }),
  });
});
// A disponibilidade do mapa externo é verificada separadamente da disposição e das interações locais.
await page.route('https://www.google.com/maps/**', (route) =>
  route.fulfill({
    body: '<html lang="pt-BR"><body>Mapa externo</body></html>',
    contentType: 'text/html',
  }),
);
const output = process.env.MIGRATION_TEST_OUTPUT || 'tmp/audit/migration';
await mkdir(output, { recursive: true });
try {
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
    await page.goto(`${base}#/localizacao`);
    await page.locator('address').waitFor();
    assert.equal(await page.locator('h1').count(), 1);
    assert.equal(await page.locator('address').innerText(), address);
    assert.equal(await page.locator('.location-route-button').getAttribute('href'), routeUrl);
    assert.equal(await page.locator('iframe').getAttribute('src'), mapUrl);
    const dimensions = await page.evaluate(() => {
      const frame = document.querySelector('iframe').getBoundingClientRect();
      const route = document.querySelector('.location-route-button').getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth > innerWidth,
        x: frame.x,
        width: frame.width,
        height: frame.height,
        bottom: frame.bottom,
        routeHeight: route.height,
      };
    });
    assert.equal(dimensions.overflow, false);
    assert.equal(dimensions.x, 0);
    assert.equal(dimensions.width, width);
    assert.ok(dimensions.height >= 240);
    assert.ok(dimensions.bottom >= height - 1);
    assert.ok(dimensions.routeHeight >= 48);
    await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
    assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
    await page.keyboard.press('Escape');
    await page.waitForFunction(
      () => document.activeElement?.getAttribute('aria-label') === 'Abrir menu',
    );
    await page.waitForFunction(() => document.body.style.overflow !== 'hidden');
    assert.equal(await page.evaluate(() => document.body.style.overflow), '');
    if (width === 360 || (width === 1024 && height === 768))
      await page.screenshot({
        path: `${output}/location-react-${width}x${height}.png`,
        fullPage: true,
      });
    console.log(`OK ${width}x${height}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
  await page.mouse.click(380, 100);
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
  await page.getByRole('link', { name: 'Localização', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  for (const scenario of ['loading', 'error', 'missing', 'blank']) {
    state = ['missing', 'blank'].includes(scenario) ? 'ready' : scenario;
    data.settings.address = scenario === 'missing' ? null : scenario === 'blank' ? '   ' : address;
    await page.goto('about:blank');
    await page.goto(`${base}#/localizacao`);
    await page.locator('.location-route-button').waitFor();
    if (scenario !== 'error') {
      await page
        .getByText('Estr. do Boqueirão, Baleia, São Pedro da Aldeia - RJ', { exact: true })
        .waitFor();
    }
    if (scenario === 'error') {
      await page.getByRole('button', { name: 'Tentar novamente' }).waitFor();
      assert.equal(
        await page.locator('address').innerText(),
        'Estr. do Boqueirão, Baleia, São Pedro da Aldeia - RJ',
      );
      state = 'ready';
      await page.getByRole('button', { name: 'Tentar novamente' }).click();
      await page.getByText(address, { exact: true }).waitFor();
    }
    assert.equal(await page.getByText('Endereço não informado.').count(), 0);
    assert.equal(await page.locator('iframe').count(), 1);
    console.log(`OK ${scenario}`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
