/**
 * Verificações da aplicação no navegador por meio do Playwright.
 * O programa reproduz ações do usuário e confere os resultados; falhas interrompem a execução.
 */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.AUTH_TEST_PLAYWRIGHT || 'playwright');
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
let profile = { id: 'alice', name: 'Alice Cliente', phone: '22999999999', marketing: false };
const addressData = {
  recipient: 'Casa',
  postalCode: '28000000',
  street: 'Rua Teste',
  number: '10',
  complement: '',
  neighborhood: 'Centro',
  city: 'Campos',
  state: 'RJ',
  reference: 'Praça',
};
let addresses = [
  { id: 'primary', data: addressData, isPrimary: true },
  { id: 'secondary', data: { ...addressData, recipient: 'Trabalho' }, isPrimary: false },
];
let failLoad = false;
await page.route('https://viacep.com.br/ws/**', async (route) =>
  route.fulfill({
    json: { logradouro: 'Rua do CEP', bairro: 'Centro', localidade: 'Campos', uf: 'RJ' },
  }),
);
await page.route('**/src/services/auth-service.ts', async (route) => {
  await route.fulfill({
    contentType: 'application/javascript',
    body: `let session={userId:'alice',name:'Nome Auth',email:'alice@example.com',expiresAt:Date.now()+600000};export async function getSession(){return session;}export const readSession=getSession;export async function getAuthToken(){return session?.userId;}export async function login(){session={userId:'bob',name:'Bob Cliente',email:'bob@example.com',expiresAt:Date.now()+600000};return session;}export const register=login;export async function logout(){session=null;}export async function recoverPassword(){return {message:'Enviado'};}export async function resetPassword(){return {message:'Alterado'};}export function sessionErrors(){return {name:'',email:'',password:'',confirmPassword:''};}`,
  });
});
await page.route('**/api/**', async (route) => {
  const request = route.request();
  const path = new URL(request.url()).pathname;
  const owner = request.headers().authorization?.replace('Bearer ', '');
  let data = null;
  if (path === '/api/store')
    data = {
      settings: {
        name: 'Teste',
        phone: null,
        address: null,
        timeZone: 'America/Sao_Paulo',
        acceptingOrders: true,
        isOpen: true,
        deliveryMinutes: 30,
        pickupMinutes: 15,
        modalities: ['delivery', 'pickup', 'local'],
      },
      hours: [],
      areas: [],
    };
  if (path === '/api/account') {
    if (failLoad) {
      await route.fulfill({
        status: 500,
        json: { error: { code: 'ERROR', message: 'Falha de teste' } },
      });
      return;
    }
    if (request.method() === 'PUT') {
      const body = request.postDataJSON();
      assert.deepEqual(Object.keys(body).sort(), ['marketing', 'name', 'phone']);
      profile = { ...profile, ...body };
    }
    data =
      owner === 'bob' ? { id: 'bob', name: 'Bob Cliente', phone: null, marketing: false } : profile;
  }
  if (path === '/api/addresses') {
    const body = request.method() !== 'GET' ? request.postDataJSON() : null;
    if (request.method() === 'DELETE') addresses = addresses.filter((item) => item.id !== body.id);
    if (request.method() === 'POST') {
      const id = body.id || 'new';
      if (body.isPrimary) addresses = addresses.map((item) => ({ ...item, isPrimary: false }));
      const saved = { id, data: body.address, isPrimary: body.isPrimary };
      addresses = [...addresses.filter((item) => item.id !== id), saved];
      data = saved;
    } else data = request.method() === 'DELETE' ? true : owner === 'bob' ? [] : addresses;
  }
  if (path === '/api/loyalty') data = { balance: owner === 'bob' ? 0 : 120 };
  if (path === '/api/orders')
    data =
      owner === 'bob'
        ? []
        : [
            {
              id: 'order-a',
              code: 'OSB123',
              status: 'completed',
              fulfillment: 'pickup',
              payment: { method: 'cash', changeFor: 5000 },
              address: null,
              createdAt: '2026-10-12T12:00:00Z',
              data: {
                items: [
                  {
                    name: 'Burger',
                    quantity: 1,
                    unitPrice: 2000,
                    selections: [{ name: 'Queijo' }],
                    notes: 'Sem cebola',
                  },
                ],
                totals: { subtotal: 2000, deliveryFee: 0, discount: 0, total: 2000 },
              },
            },
          ];
  await route.fulfill({ json: { data } });
});
async function navigate(path) {
  await page.goto(`${process.env.MIGRATION_TEST_URL || 'http://127.0.0.1:4174/base.html'}#${path}`);
}
async function fits() {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
}
try {
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [800, 360],
    [844, 390],
    [1024, 768],
    [768, 360],
  ]) {
    await page.setViewportSize({ width, height });
    await navigate('/minha-conta');
    await page.getByRole('link', { name: 'Meus dados', exact: true }).waitFor();
    await fits();
    await page.getByRole('link', { name: 'Meus dados', exact: true }).click();
    await page.getByLabel('Nome completo').waitFor();
    await fits();
    assert.equal(await page.getByLabel('E-mail', { exact: true }).getAttribute('readonly'), '');
    await navigate('/enderecos');
    await page.getByRole('button', { name: 'Excluir endereço de Trabalho' }).waitFor();
    await fits();
    const trigger = page.getByRole('button', { name: 'Excluir endereço de Trabalho' });
    await trigger.click();
    await page.getByRole('dialog').waitFor();
    assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
    await page.keyboard.press('Escape');
    assert.equal(await trigger.evaluate((element) => document.activeElement === element), true);
    await trigger.click();
    await page.getByRole('dialog').waitFor();
    await page.mouse.click(2, 2);
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    assert.equal(await trigger.evaluate((element) => document.activeElement === element), true);
    await navigate('/editar-endereco?id=secondary');
    await page.getByLabel('Rua', { exact: true }).waitFor();
    await fits();
    await navigate('/meus-pedidos');
    await page.getByText('Pedido OSB123', { exact: true }).waitFor();
    await page.getByText('Ver detalhes do pedido OSB123').click();
    await page.getByText('Sem cebola', { exact: true }).waitFor();
    await fits();
  }
  await navigate('/enderecos');
  await page.getByRole('button', { name: 'Excluir endereço de Casa' }).waitFor();
  assert.equal(
    await page.getByRole('button', { name: 'Excluir endereço de Casa' }).isDisabled(),
    true,
  );
  await page.getByRole('button', { name: 'Definir como padrão' }).click();
  await page.getByRole('button', { name: 'Excluir endereço de Trabalho', exact: true }).waitFor();
  await page.waitForFunction(
    () => document.querySelector('button[aria-label="Excluir endereço de Trabalho"]')?.disabled,
  );
  assert.equal(addresses.find((item) => item.id === 'secondary').isPrimary, true);
  await page.getByRole('button', { name: 'Excluir endereço de Casa' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Excluir endereço', exact: true })
    .click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(addresses.length, 1);
  await navigate('/editar-endereco?id=secondary');
  await page.getByRole('button', { name: 'Consultar CEP', exact: true }).click();
  await page.getByText('Endereço preenchido. Confira o número e complemento.').waitFor();
  assert.equal(await page.getByLabel('Rua', { exact: true }).inputValue(), 'Rua do CEP');
  await page.getByLabel('Rua', { exact: true }).fill('Rua Atualizada');
  await page.getByRole('button', { name: 'Salvar endereço', exact: true }).click();
  await page.getByText(/Rua Atualizada/).waitFor();
  await navigate('/editar-endereco?id=foreign');
  await page.getByText('Endereço não encontrado na sua conta.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Salvar endereço', exact: true }).count(), 0);
  await navigate('/meus-dados');
  await page.getByLabel('Nome completo').fill('SóNome');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await page.getByText(/Informe nome e sobrenome/).waitFor();
  await page.getByLabel('Nome completo').fill('Alice Atualizada');
  await page.getByLabel('Telefone com DDD (opcional)').fill('');
  await page.getByLabel('Quero receber novidades').check();
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await page.getByText('Dados salvos com sucesso!').waitFor();
  assert.equal(profile.phone, null);
  assert.equal(profile.marketing, true);
  await navigate('/minha-conta');
  await page.getByText('Olá, Alice Atualizada').waitFor();
  await navigate('/programa-fidelidade?tab=meus-pontos');
  await page.getByText('120', { exact: true }).waitFor();
  failLoad = true;
  await navigate('/meus-dados');
  await page.getByRole('button', { name: 'Tentar novamente' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Salvar alterações' }).count(), 0);
  failLoad = false;
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await page.getByLabel('Nome completo').waitFor();
  await navigate('/minha-conta');
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await navigate('/meus-dados');
  await page.getByRole('button', { name: 'Entrar', exact: true }).waitFor();
  await page.getByLabel('E-mail', { exact: true }).fill('bob@example.com');
  await page.getByLabel('Senha', { exact: true }).fill('Senha123!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.getByLabel('Nome completo').waitFor();
  assert.equal(await page.getByLabel('Nome completo').inputValue(), 'Bob Cliente');
  assert.equal(await page.getByText('Alice Atualizada').count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    'Conta: validação concluída em oito viewports; edição, retorno, saldo, falha/retry, modal e troca de cliente.',
  );
} finally {
  await browser.close();
}
