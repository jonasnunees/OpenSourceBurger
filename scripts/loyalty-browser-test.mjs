/**
 * Verificações da aplicação no navegador por meio do Playwright.
 * O programa reproduz ações do usuário e confere os resultados; falhas interrompem a execução.
 */
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdir } from 'node:fs/promises';

const server = await createServer({ server: { host: '127.0.0.1', port: 4182, strictPort: true } });
await server.listen();
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
await mkdir('tmp/audit/loyalty', { recursive: true });
try {
  for (const [width, height] of [[360, 800], [390, 844], [768, 1024], [1024, 768], [800, 360], [844, 390]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/src/services/auth-service.ts', (route) => route.fulfill({ contentType: 'application/javascript', body: `export async function getSession(){return {userId:'qa',name:'Cliente Teste',email:'qa@example.com',expiresAt:Date.now()+600000};} export const readSession=getSession; export async function getAuthToken(){return 'qa';} export async function logout(){} export async function login(){} export const register=login; export async function recoverPassword(){} export async function resetPassword(){} export function sessionErrors(){return {name:'',email:'',password:'',confirmPassword:''};}` }));
    const reward = { id: 'gift', name: 'Batata de presente', requiredPoints: 60 };
    let submitted;
    await page.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      let data;
      if (path === '/api/store') data = { settings: { name: 'Teste', phone: null, address: null, timeZone: 'America/Sao_Paulo', acceptingOrders: true, isOpen: true, deliveryMinutes: 30, pickupMinutes: 15, modalities: ['pickup', 'delivery', 'local'] }, hours: [], areas: [], rewards: [reward, { id: 'expensive', name: 'Outro prêmio', requiredPoints: 500 }] };
      else if (path === '/api/account') data = { id: 'qa', name: 'Cliente Teste', phone: '22999999999', marketing: false };
      else if (path === '/api/loyalty') data = { balance: 100 };
      else if (path === '/api/checkout') {
        submitted = route.request().postDataJSON().order;
        assert.equal(submitted.rewardId, 'gift');
        data = { id: 'order', code: 'OSB-TEST', total_cents: 2000, subtotal_cents: 2000, delivery_fee_cents: 0, discount_cents: 0 };
      } else if (path === '/api/order-confirmation') data = { id: 'order', code: 'OSB-TEST', status: 'pending', fulfillment: 'pickup', payment: { method: 'at-store' }, subtotal_cents: 2000, total_cents: 2000, discount_cents: 0, delivery_fee_cents: 0, created_at: new Date().toISOString(), customer_name: 'Cliente Teste', data: { items: [{ name: 'Lanche', quantity: 1, unitPrice: 2000, selections: [], notes: '' }], reward } };
      else data = [];
      await route.fulfill({ json: { data } });
    });
    await page.addInitScript(() => {
      localStorage.setItem('osb-react-cart-v1', JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), items: [{ id: 'line', productId: 'burger', name: 'Lanche', basePrice: 2000, quantity: 1, selections: [], notes: '' }] }));
      localStorage.setItem('osb-react-fulfillment-v1', JSON.stringify({ modality: 'pickup', address: null }));
      sessionStorage.setItem('osb-react-fulfillment-v1', JSON.stringify({ modality: 'pickup', address: null }));
    });
    await page.goto('http://127.0.0.1:4182/base.html#/finalizar-pedido');
    await page.getByText('Saldo: 100 pontos', { exact: true }).waitFor();
    const select = page.getByLabel('Prêmio do pedido');
    assert.equal(await select.locator('option[value="expensive"]').isDisabled(), true);
    await select.selectOption('gift');
    await page.getByText(/Você confirma o uso de 60 pontos/).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.screenshot({ path: `tmp/audit/loyalty/checkout-${width}x${height}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Finalizar pedido', exact: true }).click();
    await page.waitForURL('**#/pedido-confirmado');
    await page.getByText(/Prêmio: Batata de presente/).waitFor();
    assert.ok(submitted);
    await page.reload();
    await page.getByText(/Prêmio: Batata de presente/).waitFor();
    assert.deepEqual(errors, []);
    console.log(`Resgate validado: ${width}x${height}`);
    await context.close();
  }
} finally { await browser.close(); await server.close(); }
