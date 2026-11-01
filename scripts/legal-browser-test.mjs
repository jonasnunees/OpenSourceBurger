import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.AUTH_TEST_PLAYWRIGHT || '@playwright/test');
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
const page = await browser.newPage({ hasTouch: true });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const normalize = (value) => value.replace(/\s+/g, ' ').trim();
try {
  for (const name of ['termos-de-uso', 'politica-de-privacidade']) {
    await page.goto(`http://127.0.0.1:4174/src/pages/${name}.html`);
    const legacy = normalize(await page.locator('.legal-body').innerText());
    for (const [width, height] of [
      [360, 800], [390, 844], [768, 1024], [1024, 768],
      [800, 360], [844, 390], [768, 360], [1024, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto(`http://127.0.0.1:4174/base.html#/${name}`);
      await page.locator('.legal-section').first().waitFor();
      assert.equal(normalize(await page.locator('.legal-body').innerText()), legacy);
      assert.equal(await page.locator('.legal-section').count(), 9);
      assert.equal(await page.locator('time').getAttribute('datetime'), '2026-11-01');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('.legal-footer').scrollIntoViewIfNeeded();
      assert.ok(await page.locator('.legal-footer a').first().isVisible());
      assert.equal(await page.locator('.legal-footer a').first().getAttribute('href'), '#/cadastro');
    }
    await page.locator('.legal-footer a').last().click();
    await page.waitForURL(`**#/${name === 'termos-de-uso' ? 'politica-de-privacidade' : 'termos-de-uso'}`);
  }
  assert.deepEqual(errors, []);
  console.log('Documentos React e legados equivalentes; 16 cenários móveis sem overflow, rodapé acessível e links válidos.');
} finally {
  await browser.close();
}
