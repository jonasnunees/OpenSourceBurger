import test from "node:test";
import assert from "node:assert/strict";
import { criarHandlerCadastro } from "../server/cadastro.js";
const config = { origem: "https://burger.example", segredo: "a".repeat(64), local: false };
const ok = { ok: true, status: 200, corpo: { status: true }, cookies: [] };
function ambiente(opcoes = {}) {
  const chamadas = [];
  const handler = criarHandlerCadastro({ configuracao: () => config, migracao: async () => {}, limitar: async () => true, recuperacaoHabilitada: true,
    provedor: async (...args) => { chamadas.push(args); return ok; }, ...opcoes });
  return { chamadas, async pedir(acao, body, headers = {}) {
    let texto; const cabecalhos = {};
    const res = { setHeader: (k,v) => { cabecalhos[k] = v; }, end: v => { texto = v; } };
    await handler({ url: "/api/auth/" + acao, method: "POST", body, headers: { origin: config.origem, "x-osb-request": "1", "content-type": "application/json", ...headers } }, res);
    return { status: res.statusCode, texto, dados: JSON.parse(texto), cabecalhos };
  } };
}
const dados = { token: "segredo-temporario", senha: "Senha-nova-segura1", confirmacaoSenha: "Senha-nova-segura1" };
test("recuperação usa origem fixa, contrato oficial e resposta neutra sem credenciais", async () => {
  const app = ambiente();
  const r = await app.pedir("recuperar-senha", { email: " ANA@example.com ", redirectTo: "https://evil.example" });
  assert.equal(r.status, 200);
  assert.equal(r.cabecalhos["Cache-Control"], "no-store");
  assert.deepEqual(app.chamadas[0].slice(1), ["", "request-password-reset", { email: "ana@example.com", redirectTo: config.origem + "/pages/redefinir-senha.html" }]);
  const ausente = ambiente({ provedor: async () => ({ ok: false, status: 404, corpo: { code: "USER_NOT_FOUND" } }) });
  assert.equal((await ausente.pedir("recuperar-senha", { email: "nao@example.com" })).texto, r.texto);
});
test("limite por e-mail não revela conta e falhas de envio não anunciam sucesso", async () => {
  const app = ambiente({ limitar: async (_,categoria) => categoria !== "recuperacao-email" });
  assert.equal((await app.pedir("recuperar-senha", { email: "ana@example.com" })).status, 200);
  assert.equal(app.chamadas.length, 0);
  for (const status of [429, 500]) {
    const falha = ambiente({ provedor: async () => ({ ok: false, status, corpo: {} }) });
    assert.equal((await falha.pedir("recuperar-senha", { email: "ana@example.com" })).status, status === 429 ? 429 : 503);
  }
});
test("redefinição valida senha e confirmação no servidor e só aceita sucesso oficial", async () => {
  const app = ambiente();
  assert.equal((await app.pedir("redefinir-senha", { ...dados, senha: "curta" })).status, 400);
  assert.equal((await app.pedir("redefinir-senha", { ...dados, confirmacaoSenha: "diferente" })).status, 400);
  assert.equal(app.chamadas.length, 0);
  const r = await app.pedir("redefinir-senha", dados);
  assert.equal(r.status, 200);
  assert.equal(r.dados.etapa, "senha-alterada");
  assert.deepEqual(app.chamadas[0].slice(1), ["", "reset-password", { token: dados.token, newPassword: dados.senha }]);
  assert.match(r.cabecalhos["Set-Cookie"].join(";"), /Max-Age=0/);
  assert.doesNotMatch(r.texto, /segredo-temporario|Senha-nova-segura1/);
});
test("token inválido, expirado e reutilizado são recusados pelo provedor", async () => {
  for (const code of ["INVALID_TOKEN", "TOKEN_EXPIRED", "TOKEN_ALREADY_USED"]) {
    const app = ambiente({ provedor: async () => ({ ok: false, status: 400, corpo: { code } }) });
    const r = await app.pedir("redefinir-senha", dados);
    assert.equal(r.status, 400);
    assert.equal(r.dados.campos.token, "invalido");
    assert.equal(r.cabecalhos["Set-Cookie"], undefined);
  }
});
test("CSRF, limite IP, indisponibilidade e gate bloqueiam redefinição", async () => {
  const app = ambiente();
  assert.equal((await app.pedir("redefinir-senha", dados, { origin: "https://evil.example" })).status, 403);
  assert.equal(app.chamadas.length, 0);
  assert.equal((await ambiente({ limitar: async () => false }).pedir("redefinir-senha", dados)).status, 429);
  assert.equal((await ambiente({ provedor: async () => { throw new Error(dados.token); } }).pedir("redefinir-senha", dados)).status, 503);
  assert.equal((await ambiente({ recuperacaoHabilitada: false }).pedir("redefinir-senha", dados)).status, 503);
});

test("roteamento dinâmico da Vercel aceita somente ação idêntica ao caminho", async () => {
  for (const [sufixo, status] of [["?acao=recuperar-senha", 200], ["?acao=entrar", 404], ["?token=segredo", 404], ["?acao=recuperar-senha&acao=recuperar-senha", 404]]) {
    const r = await ambiente().pedir("recuperar-senha" + sufixo, { email: "ana@example.com" });
    assert.equal(r.status, status);
  }
});

test("entrada Vercel resolve reescrita explícita sem executar autenticação em método errado", async () => {
  const { default: entrada } = await import("../api/auth.js");
  for (const req of [
    { url: "/api/auth?acao=recuperar-senha", query: { acao: "recuperar-senha" } },
    { url: "/api/auth/recuperar-senha", query: { acao: "recuperar-senha" } },
  ]) {
    let texto;
    const res = { setHeader() {}, end(v) { texto = v; } };
    await entrada({ ...req, method: "GET", headers: {} }, res);
    assert.equal(res.statusCode, 405);
    assert.match(texto, /Método/);
  }
});
