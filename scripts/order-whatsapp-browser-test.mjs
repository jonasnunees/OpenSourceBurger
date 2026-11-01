/**
 * Confere a segunda confirmação no navegador com comprovantes fictícios, sem enviar mensagens.
 * Valida o destinatário, os dados preparados e o acesso por toque em smartphones e tablets.
 */
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdir } from 'node:fs/promises';

const receipt = {
  id: 'order',
  code: '#0001',
  status: 'pending',
  fulfillment: 'delivery',
  created_at: '2026-11-01T14:31:10Z',
  customer_name: 'Cliente de teste',
  payment: { method: 'cash', changeFor: 10000 },
  notes: 'Tocar a campainha',
  subtotal_cents: 5000,
  total_cents: 5300,
  delivery_fee_cents: 500,
  discount_cents: 200,
  coupon_code: 'PROMO',
  address_snapshot: {
    recipient: 'Cliente',
    street: 'Rua de teste',
    number: '10',
    neighborhood: 'Centro',
    city: 'Cidade',
    state: 'RJ',
    postalCode: '28000-000',
    complement: 'Casa 2',
    reference: 'Portão azul',
  },
  data: {
    items: [
      {
        name: 'Hambúrguer & queijo',
        quantity: 2,
        unitPrice: 2500,
        selections: [{ name: 'Bacon extra' }],
        notes: 'Sem cebola',
      },
    ],
    reward: { name: 'Batata', requiredPoints: 60 },
  },
};
const server = await createServer({ server: { host: '127.0.0.1', port: 4183, strictPort: true } });
await server.listen();
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
await mkdir('tmp/audit/order-whatsapp', { recursive: true });
try {
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [800, 360],
    [844, 390],
  ]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
    const page = await context.newPage();
    const errors = [];
    let currentReceipt = structuredClone(receipt);
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/src/services/auth-service.ts', (route) =>
      route.fulfill({
        contentType: 'application/javascript',
        body: 'export async function getSession(){return null;} export const readSession=getSession; export async function getAuthToken(){return null;} export async function logout(){} export async function login(){} export const register=login; export async function recoverPassword(){} export async function resetPassword(){} export function sessionErrors(){return {};}',
      }),
    );
    await page.route('**/api/**', (route) => {
      const path = new URL(route.request().url()).pathname;
      const data =
        path === '/api/order-confirmation'
          ? currentReceipt
          : path === '/api/store'
            ? {
                settings: {
                  name: 'Teste',
                  phone: '(55) 99999-1234',
                  address: null,
                  timeZone: 'America/Sao_Paulo',
                  acceptingOrders: true,
                  isOpen: true,
                  deliveryMinutes: 30,
                  pickupMinutes: 15,
                  modalities: ['pickup', 'delivery', 'local'],
                },
                hours: [],
                areas: [],
                rewards: [],
              }
            : [];
      return route.fulfill({ json: { data } });
    });
    await page.addInitScript(() =>
      sessionStorage.setItem('osb-react-order-receipt-v1', 'test-request'),
    );
    await page.goto('http://127.0.0.1:4183/base.html#/pedido-confirmado');
    const button = page.getByRole('link', { name: 'Confirmar pedido no Whatsapp', exact: true });
    await button.waitFor();
    const url = new URL(await button.getAttribute('href'));
    assert.equal(url.origin, 'https://wa.me');
    assert.equal(url.pathname, '/5555999991234');
    const message = url.searchParams.get('text');
    for (const text of [
      '*Confirmação do pedido #0001*',
      'Cliente de teste',
      '2 × Hambúrguer & queijo',
      'Bacon extra',
      'Sem cebola',
      'Tocar a campainha',
      'Rua de teste, 10',
      'Casa 2',
      'Portão azul',
      'Prêmio: Batata (60 pontos)',
      'Troco para:',
      'Desconto (PROMO)',
      '*Total:',
    ])
      assert.ok(message.includes(text), text);
    assert.match(message, /Total: R\$\s53,00/);
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    assert.ok(box.height >= 48);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    );
    await page.screenshot({
      path: `tmp/audit/order-whatsapp/${width}x${height}.png`,
      fullPage: true,
    });
    for (const fulfillment of ['pickup', 'local']) {
      currentReceipt = {
        ...receipt,
        fulfillment,
        address_snapshot: null,
        payment: { method: 'credit-card', brand: 'Amex' },
      };
      await page.reload();
      await button.waitFor();
      const text = new URL(await button.getAttribute('href')).searchParams.get('text');
      assert.ok(text.includes(fulfillment === 'pickup' ? 'Retirar no local' : 'Consumir no local'));
      assert.ok(text.includes('American Express'));
      assert.ok(!text.includes('Endereço de entrega'));
      assert.ok(!text.includes('Taxa de entrega'));
    }
    currentReceipt = { ...receipt, status: 'cancelled' };
    await page.reload();
    await page.getByText('Pedido #0001 — Cancelado', { exact: true }).waitFor();
    assert.equal(await button.count(), 0);
    assert.deepEqual(errors, []);
    console.log(`Confirmação por WhatsApp validada: ${width}x${height}`);
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
