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

let profileCalls = 0;
let addressCalls = 0;
const session = {
  userId: 'fixture',
  name: 'Cliente Teste',
  email: 'cliente@example.com',
  expiresAt: Date.now() + 600000,
};
await page.route('**/src/services/auth-service.ts', async (route) => {
  await route.fulfill({
    contentType: 'application/javascript',
    body: `let session=null; export function sessionErrors(i){return {name:'',email:i.email!==undefined&&!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(i.email)?'Informe um e-mail válido.':'',password:i.password!==undefined&&i.password.length<8?'A senha deve ter pelo menos 8 caracteres.':'',confirmPassword:i.confirmPassword!==undefined&&i.confirmPassword!==i.password?'As senhas não coincidem.':''}}; export async function getSession(){return session};export const readSession=getSession;export async function getAuthToken(){return 'fixture';}export async function login(i){if(i.password==='incorreta')throw Error('E-mail ou senha incorretos.');session=${JSON.stringify(session)};return session;}export const register=login;export async function logout(){session=null;}export async function recoverPassword(){return {message:'Se o e-mail estiver cadastrado, enviaremos um link.'}}export async function resetPassword(i){if(i.token==='expired')throw Error('expired');return {message:'Sua senha foi redefinida com sucesso.'}}`,
  });
});
await page.route('**/api/**', async (route) => {
  const path = new URL(route.request().url()).pathname;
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
  if (path === '/api/account' && route.request().method() === 'POST') {
    profileCalls++;
    data = { id: 'fixture', name: 'Cliente Teste', phone: '22999999999', marketing: false };
  }
  if (path === '/api/addresses' && route.request().method() === 'POST') {
    addressCalls++;
    data = { id: 'address-fixture' };
  }
  await route.fulfill({ json: { data } });
});
await page.route('https://viacep.com.br/**', (route) =>
  route.fulfill({
    json: { logradouro: 'Rua Teste', bairro: 'Centro', localidade: 'Cidade', uf: 'RJ' },
  }),
);
const base = process.env.MIGRATION_TEST_URL || 'http://127.0.0.1:4174/base.html';
await page.goto(base + '#/login?redirect=%2Fmeus-pedidos');
assert.equal(await page.getByText('Continuar como visitante', { exact: true }).count(), 0);
await page.goto(base + '?token=expired#/redefinir-senha');
await page.getByLabel('Nova senha', { exact: true }).fill('Abcdef1!');
await page.getByLabel('Confirmar nova senha', { exact: true }).fill('Abcdef1!');
await page.getByRole('button', { name: 'Salvar nova senha' }).click();
await page.getByText('Não foi possível redefinir a senha.', { exact: false }).waitFor();
for (const [width, height] of [
  [360, 800],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [800, 360],
  [844, 390],
]) {
  await page.setViewportSize({ width, height });
  for (const route of ['/login', '/cadastro', '/recuperar-senha', '/redefinir-senha']) {
    await page.goto(base + '#' + route);
    await page.locator('h1').waitFor();
    await page.waitForTimeout(120);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      `${route} ${width} overflow`,
    );
  }
}
await page.goto(base + '#/cadastro?redirect=%2Fcardapio');
await page.getByRole('button', { name: 'Avançar', exact: true }).click();
await page.getByText('Informe nome e sobrenome.').waitFor();
await page.getByLabel('Nome completo', { exact: true }).fill('Cliente Teste');
await page.getByLabel('Data de nascimento').fill('1990-01-01');
await page.getByRole('button', { name: 'Avançar', exact: true }).click();
await page.getByLabel('Telefone / WhatsApp').fill('22999999999');
assert.equal(await page.getByLabel('Telefone / WhatsApp').inputValue(), '(22) 99999-9999');
await page.getByRole('button', { name: 'Avançar', exact: true }).click();
await page.getByLabel('CEP', { exact: true }).fill('28940000');
await page.getByRole('button', { name: 'Consultar CEP' }).click();
await page.getByText('Endereço encontrado.', { exact: false }).waitFor();
await page.getByLabel('Número', { exact: true }).fill('10');
await page.getByRole('button', { name: 'Avançar', exact: true }).click();
await page.getByLabel('E-mail', { exact: true }).fill('cliente@example.com');
await page.getByLabel('Senha', { exact: true }).fill('Abcdef1!');
await page.getByLabel('Confirmar senha', { exact: true }).fill('Abcdef1!');
await page.getByRole('button', { name: 'Avançar', exact: true }).click();
await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
await page.getByText('Aceite a Política de Privacidade.', { exact: true }).waitFor();
await page.getByLabel('Li e aceito os Termos de Uso').check();
await page.getByLabel('Li e aceito a Política de Privacidade (LGPD)').check();
await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
await page
  .getByRole('heading', { name: 'Conta criada!' })
  .waitFor()
  .catch(async (error) => {
    console.error(await page.locator('main').innerText());
    console.error({ profileCalls, addressCalls });
    await browser.close();
    throw error;
  });
assert.equal(profileCalls, 1);
assert.equal(addressCalls, 1);
await page.goto(base + '#/recuperar-senha?redirect=%2Fmodalidade');
await page.getByLabel('E-mail cadastrado').fill('cliente@example.com');
await page.getByRole('button', { name: 'Enviar link' }).click();
await page.getByRole('heading', { name: 'E-mail enviado!' }).waitFor();
await page.goto(base + '?token=fixture#/redefinir-senha?redirect=%2Fmodalidade');
await page.getByLabel('Nova senha', { exact: true }).fill('Abcdef1!');
assert.equal(page.url().includes('token='), false);
await page.getByLabel('Confirmar nova senha', { exact: true }).fill('Abcdef1!');
await page.getByRole('button', { name: 'Salvar nova senha' }).click();
await page.getByText('Sua senha foi redefinida com sucesso. Entre com a nova senha.').waitFor();
await page.getByLabel('E-mail', { exact: true }).fill('cliente@example.com');
await page.getByLabel('Senha', { exact: true }).fill('incorreta');
await page.getByRole('button', { name: 'Entrar', exact: true }).click();
await page.getByText('E-mail ou senha incorretos.').waitFor();
await page.getByLabel('Senha', { exact: true }).fill('Abcdef1!');
await page.getByRole('button', { name: 'Entrar', exact: true }).click();
await page.waitForTimeout(600);
assert.equal(new URL(page.url()).hash, '#/modalidade');
console.log(
  'PASS: responsive 6 viewports × 4 pages; 5 registration steps; validation, masks, CEP, profile/address persistence; recovery success; reset query token removed; login failure and intended return. Test doubles only.',
);
await browser.close();
