import test from 'node:test';
import assert from 'node:assert/strict';
import { criarHandlerCadastro } from '../server/cadastro.js';
import { ErroSessao } from '../server/sessao.js';

const usuario = { id: 'conta-a', email: 'ana@example.com', emailVerified: true };
const sessao = (u = usuario) => ({ user: u, session: { userId: u.id,
  createdAt: new Date(Date.now() - 1000).toISOString(), expiresAt: new Date(Date.now() + 60000).toISOString() } });
const ok = (corpo, cookies = []) => ({ ok: true, status: 200, corpo, cookies });
const entrada = { senha: 'senha-atual', confirmacao: true };
function ambiente(opcoes = {}) {
  const chamadas = [], exclusoes = [];
  const handler = criarHandlerCadastro({
    configuracao: () => ({ origem: 'https://burger.example', segredo: 'b'.repeat(64), local: false }),
    migracao: async () => {}, limitar: async () => true,
    excluirConta: async u => { exclusoes.push(u); if (opcoes.erroBanco) throw opcoes.erroBanco; },
    provedor: async (_, cookie, caminho, dados) => {
      chamadas.push({ cookie, caminho, dados });
      if (caminho === 'get-session') return ok(opcoes.semSessao ? null : sessao(cookie.includes('temporaria') && opcoes.outraConta ? { ...usuario, id: 'conta-b' } : usuario));
      if (caminho === 'sign-in/email') return opcoes.falhaSenha ?? ok({}, ['__Secure-neon-auth.session_token=temporaria; Path=/; Secure; HttpOnly']);
      if (opcoes.erroLogout) throw new Error('TIMEOUT');
      return ok({ success: true });
    },
    ...(opcoes.dependencias ?? {}),
  });
  async function request(corpo = entrada, extras = {}) {
    let texto; const headers = {};
    const req = { method: 'POST', url: '/api/auth/excluir-conta', body: corpo,
      headers: { 'content-type': 'application/json', origin: 'https://burger.example', 'x-osb-request': '1',
        cookie: '__Secure-neon-auth.session_token=original', ...extras } };
    const res = { setHeader: (k,v) => { headers[k] = v; }, end: v => { texto = v; } };
    await handler(req,res);
    return { status: res.statusCode, dados: JSON.parse(texto), texto, headers };
  }
  return { chamadas, exclusoes, request };
}

test('exclusão exige sessão real antes da senha ou do banco', async () => {
  const app = ambiente({ semSessao: true });
  assert.equal((await app.request()).status, 401);
  assert.deepEqual(app.chamadas.map(c=>c.caminho), ['get-session']);
  assert.equal(app.exclusoes.length, 0);
});
test('confirmação é obrigatória e identificadores externos são rejeitados', async () => {
  for (const corpo of [{ senha: '' }, { ...entrada, confirmacao: false }, { ...entrada, id: 'outra' }, { ...entrada, email: 'outro@example.com' }]) {
    const app = ambiente();
    assert.equal((await app.request(corpo)).status, 400);
    assert.equal(app.exclusoes.length, 0);
    assert.equal(app.chamadas.length, 1);
  }
});
test('senha incorreta não apaga conta nem cookies', async () => {
  const app = ambiente({ falhaSenha: { ok: false, status: 401, corpo: { segredo: 'interno' }, cookies: [] } });
  const r = await app.request();
  assert.equal(r.status,401);
  assert.match(r.dados.mensagem,/Senha incorreta/);
  assert.equal(app.exclusoes.length,0);
  assert.equal(r.headers['Set-Cookie'],undefined);
  assert.doesNotMatch(r.texto,/interno|senha-atual/);
});
test('sessão criada pela senha precisa pertencer à identidade original', async () => {
  const app = ambiente({ outraConta: true });
  assert.equal((await app.request()).status,503);
  assert.equal(app.exclusoes.length,0);
  assert.equal(app.chamadas.at(-1).caminho,'sign-out');
});
test('sucesso somente após exclusão confirmada, sem retornar sessão temporária', async () => {
  const app = ambiente(); const r = await app.request();
  assert.equal(r.status,200);
  assert.equal(r.dados.etapa,'conta-excluida');
  assert.equal(app.exclusoes[0].id,usuario.id);
  assert.deepEqual(app.chamadas[1].dados,{ email: usuario.email, password: entrada.senha, rememberMe: false });
  assert.match(app.chamadas[2].cookie,/temporaria/);
  assert.match(r.headers['Set-Cookie'].join(';'),/Max-Age=0/);
  assert.doesNotMatch(r.headers['Set-Cookie'].join(';'),/temporaria/);
  assert.doesNotMatch(r.texto,/senha-atual|conta-a|session_token/);
});
test('pedido em andamento mantém acesso e encerra somente a sessão temporária', async () => {
  const app = ambiente({ erroBanco: new ErroSessao(409,'Pedido em andamento') });
  const r = await app.request();
  assert.equal(r.status,409);
  assert.equal(r.headers['Set-Cookie'],undefined);
  assert.equal(app.chamadas.at(-1).caminho,'sign-out');
  assert.match(app.chamadas.at(-1).cookie,/temporaria/);
});
test('timeout do banco nunca anuncia sucesso nem descarta cookie de acesso', async () => {
  const app = ambiente({ erroBanco: new Error('TIMEOUT secret'), erroLogout: true });
  const r = await app.request();
  assert.equal(r.status,503);
  assert.equal(r.headers['Set-Cookie'],undefined);
  assert.doesNotMatch(r.texto,/secret|conta-excluida/);
});
test('falha da limpeza da sessão temporária não oculta exclusão já confirmada', async () => {
  assert.equal((await ambiente({ erroLogout: true }).request()).dados.etapa,'conta-excluida');
});
test('origem externa e limite de tentativas impedem conferência de senha e exclusão', async () => {
  const externo = ambiente();
  assert.equal((await externo.request(entrada,{ origin: 'https://externo.example' })).status,403);
  assert.equal(externo.chamadas.length,0);
  const limitado = ambiente({ dependencias: { limitar: async () => false } });
  assert.equal((await limitado.request()).status,429);
  assert.equal(limitado.chamadas.length,1);
  assert.equal(limitado.exclusoes.length,0);
});
