import test from "node:test";
import assert from "node:assert/strict";
import { criarHandlerCadastro } from "../server/cadastro.js";
import { validarCadastro, validarSenha, destinoAposCadastro } from "../src/scripts/regras-cadastro.js";
import { gravarRascunho, lerRascunho } from "../server/cookies-cadastro.js";
import { cookiesDaResposta, cookieNeon, sessaoVigente, chamarNeon } from "../server/neon-auth.js";
import { obterConfiguracaoAuth } from "../server/configuracao-auth.js";

const config = { origem: "https://burger.example", servico: "https://ep-teste.neonauth.neon.tech/neondb/auth", segredo: "b".repeat(64), local: false };
const dados = { nome: "Ana Silva", email: "ANA@example.com ", telefone: "22999998888", ofertas: false, aceiteTermos: true };
const usuario = { id: "usuario-a", email: "ana@example.com", emailVerified: true };
const dadosSessao = (user = usuario) => ({ user, session: { userId: user.id, createdAt: new Date(Date.now() - 60000).toISOString(), expiresAt: new Date(Date.now() + 86400000).toISOString() } });
const aceito = (corpo, cookies = []) => ({ ok: true, status: 200, corpo, cookies });

function ambiente(opcoes = {}) {
  const chamadas = [];
  const salvos = [];
  const contadores = new Map();
  const handler = criarHandlerCadastro({
    configuracao: () => config,
    migracao: async () => {},
    limitar: async (_, categoria, chave, limite) => {
      const k = categoria + ":" + chave;
      const n = (contadores.get(k) || 0) + 1;
      contadores.set(k, n);
      return n <= limite;
    },
    salvarPerfil: async (u, r) => { salvos.push({ u, r }); },
    provedor: async (_, cookies, caminho, corpo) => {
      chamadas.push({ caminho, corpo, cookies });
      if (caminho === "get-session") return aceito(dadosSessao());
      if (caminho === "sign-up/email") return aceito({ user: { ...usuario, emailVerified: false }, token: "segredo-nao-publico" });
      if (caminho === "email-otp/verify-email") return aceito({ status: true, token: "segredo-nao-publico" }, ["__Secure-neon-auth.session_token=nova-sessao; Path=/; Secure; HttpOnly; SameSite=Lax"]);
      return aceito({ success: true });
    },
    ...opcoes,
  });
  async function requisitar(acao, corpo, cookie = "", headers = {}) {
    const req = {
      url: "/api/auth/" + acao, method: corpo === undefined ? "GET" : "POST", body: corpo,
      headers: { origin: config.origem, "content-type": "application/json", "x-osb-request": "1", cookie, ...headers },
      socket: { remoteAddress: "127.0.0.1" },
    };
    const cabecalhos = {};
    let texto;
    const res = { setHeader: (k, v) => { cabecalhos[k] = v; }, end: (v) => { texto = v; } };
    await handler(req, res);
    return { status: res.statusCode, dados: JSON.parse(texto), headers: cabecalhos, texto };
  }
  return { requisitar, chamadas, salvos, contadores };
}

function rascunho(extra = {}) {
  return gravarRascunho(config, { nome: "Ana Silva", email: "ana@example.com", telefone: null, ofertas: false, nonce: "tentativa-1", aceitoEm: new Date().toISOString(), id: usuario.id, ...extra }).split(";")[0];
}

test("cadastro exige WhatsApp com DDD e aceita ofertas desmarcadas, sem nascimento", () => {
  assert.deepEqual(validarCadastro({ ...dados, nome: "Ana" }).erros, {});
  assert.equal(validarSenha("Abcdefg1", "Abcdefg1"), "");
  assert.ok(validarSenha("abcdefg", "abcdefg"));
  const resultado = validarCadastro(dados);
  assert.deepEqual(resultado.erros, {});
  assert.equal(resultado.dados.email, "ana@example.com");
  assert.equal(resultado.dados.telefone, "22999998888");
  for (const telefone of [undefined, null, "", "123", "abc"]) assert.ok(validarCadastro({ ...dados, telefone }).erros.telefone);
  for (const entrada of [{ ...dados, nome: "" }, { ...dados, email: "errado" }, { ...dados, telefone: "abc" }, { ...dados, aceiteTermos: "true" }, { ...dados, ofertas: "sim" }]) assert.ok(Object.keys(validarCadastro(entrada).erros).length);
  assert.equal(validarSenha("Senha de 12+!", "Senha de 12+!"), "");
  assert.ok(validarSenha("curta", "curta"));
  assert.ok(validarSenha("Senha de 12+!", "outra"));
});

test("destinos externos, codificados e manipulados caem no destino interno padrão", () => {
  for (const destino of ["https://mal.example", "//mal.example", "/\\mal.example", "%2f%2fmal.example", "/pages/carrinho.html?url=evil", null]) assert.equal(destinoAposCadastro(destino), "/pages/minha-conta.html");
  assert.equal(destinoAposCadastro("/pages/carrinho.html"), "/pages/carrinho.html");
});

test("rascunho é cifrado, expira e rejeita alteração; não serve como sessão", () => {
  const agora = Date.now();
  const cookie = gravarRascunho(config, { nome: "Ana Silva", nonce: "unico" }, agora);
  assert.doesNotMatch(cookie, /Ana|Silva/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.equal(lerRascunho(config, cookie, agora).nome, "Ana Silva");
  assert.equal(lerRascunho(config, cookie, agora + 86400001), null);
  assert.equal(lerRascunho({ ...config, segredo: "a".repeat(64) }, cookie), null);
  assert.equal(cookieNeon(config, cookie), "");
});

test("cookies de sessão são HttpOnly, host-only, Lax, limitados e não expõem cache/JWT", () => {
  const headers = new Headers();
  headers.append("set-cookie", "__Secure-neon-auth.session_token=abc; Domain=.example; Path=/auth; Max-Age=9999999; SameSite=None; Partitioned");
  headers.append("set-cookie", "__Secure-neon-auth.local.session_data=cache; Path=/");
  const [cookie] = cookiesDaResposta(config, headers);
  assert.match(cookie, /Max-Age=604800/i);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/i);
  assert.doesNotMatch(cookie, /Domain|Partitioned|session_data/);
  const [local] = cookiesDaResposta({ ...config, local: true }, headers);
  assert.match(local, /^osb_neon_session=abc/);
  assert.doesNotMatch(local, /; Secure/);
  assert.equal(cookieNeon({ ...config, local: true }, "outro=x; osb_neon_session=abc"), "__Secure-neon-auth.session_token=abc");
  assert.equal(cookieNeon(config, "__Secure-neon-auth.session_token=a; __Secure-neon-auth.session_token=b"), "");
});

test("validade no servidor respeita expiração do Neon e limite absoluto de sete dias", () => {
  const dados = dadosSessao();
  assert.equal(sessaoVigente(dados).id, usuario.id);
  dados.session.createdAt = new Date(Date.now() - 8 * 86400000).toISOString();
  assert.equal(sessaoVigente(dados), null);
  dados.session.createdAt = new Date().toISOString();
  dados.session.expiresAt = "invalido";
  assert.equal(sessaoVigente(dados), null);
  assert.equal(sessaoVigente(null), null);
});

test("configuração exige habilitação explícita e não permite HTTP de produção", () => {
  const env = { AUTH_ORIGIN: config.origem, NEON_AUTH_BASE_URL: config.servico, AUTH_COOKIE_SECRET: config.segredo, AUTH_SIGNUP_ENABLED: "true", NODE_ENV: "production" };
  assert.equal(obterConfiguracaoAuth(env).local, false);
  assert.throws(() => obterConfiguracaoAuth({ ...env, AUTH_ORIGIN: "http://localhost:3000" }));
  assert.throws(() => obterConfiguracaoAuth({ ...env, AUTH_SIGNUP_ENABLED: "false" }));
  assert.throws(() => obterConfiguracaoAuth({ ...env, AUTH_COOKIE_SECRET: "curto" }));
});

test("preparo registra aceite real no servidor e nunca persiste senha", async () => {
  const app = ambiente();
  const resposta = await app.requisitar("preparar", { ...dados, aceitoEm: "2000-01-01", id: "outra-pessoa", senha: "não guardar" });
  assert.equal(resposta.status, 200);
  const gravado = lerRascunho(config, resposta.headers["Set-Cookie"][0]);
  assert.equal(gravado.nome, "Ana Silva");
  assert.equal(gravado.id, undefined);
  assert.equal(gravado.senha, undefined);
  assert.notEqual(gravado.aceitoEm, "2000-01-01");
  assert.equal(app.salvos.length, 0);
});

test("API bloqueia CSRF, métodos, endpoints internos do provedor e JSON inválido", async () => {
  const app = ambiente();
  assert.equal((await app.requisitar("preparar", dados, "", { origin: "https://evil.example" })).status, 403);
  assert.equal((await app.requisitar("preparar", dados, "", { "x-osb-request": "" })).status, 403);
  assert.equal((await app.requisitar("preparar", dados, "", { "content-type": "text/plain" })).status, 415);
  assert.equal((await app.requisitar("preparar", "{errado")).status, 400);
  assert.equal((await app.requisitar("preparar", { ...dados, nome: "x".repeat(13000) })).status, 413);
  assert.equal((await app.requisitar("cadastro", undefined)).status, 405);
  assert.equal((await app.requisitar("sign-up/email", dados)).status, 404);
  assert.equal(app.chamadas.length, 0);
});

test("API valida dados e senha antes de chamar o provedor", async () => {
  const app = ambiente();
  assert.equal((await app.requisitar("preparar", { ...dados, aceiteTermos: false })).status, 400);
  assert.equal((await app.requisitar("cadastro", { senha: "curta", confirmacaoSenha: "curta" }, rascunho())).status, 400);
  assert.equal((await app.requisitar("cadastro", { senha: "Senha de 12+!", confirmacaoSenha: "Senha de 12+!" })).status, 401);
  assert.equal(app.chamadas.length, 0);
});

test("criação confirmada não expõe credenciais, não grava perfil e bloqueia envios duplicados", async () => {
  const app = ambiente();
  const corpo = { senha: "Senha de 12+!", confirmacaoSenha: "Senha de 12+!", id: "injetado" };
  const respostas = await Promise.all([app.requisitar("cadastro", corpo, rascunho()), app.requisitar("cadastro", corpo, rascunho())]);
  assert.deepEqual(respostas.map(r => r.status).sort(), [201, 409]);
  assert.equal(app.chamadas.length, 1);
  assert.equal(app.salvos.length, 0);
  assert.equal(app.chamadas[0].corpo.name, "Ana Silva");
  for (const r of respostas) {
    assert.equal(r.headers["Cache-Control"], "no-store");
    assert.doesNotMatch(r.texto, /segredo-nao-publico|password|token/);
  }
});

test("rejeição ou rede incerta nunca vira criação confirmada nem reenvio automático", async () => {
  for (const provedor of [async () => ({ ok: false, status: 500, corpo: { message: "detalhe sensível" }, cookies: [] }), async () => { throw new Error("senha=secreta"); }, async () => aceito({})]) {
    const app = ambiente({ provedor });
    const r = await app.requisitar("cadastro", { senha: "Senha de 12+!", confirmacaoSenha: "Senha de 12+!" }, rascunho());
    assert.equal(r.status, 503);
    assert.doesNotMatch(r.texto, /contaCriada|sensível|secreta/);
  }
});

test("confirmação consulta sessão vigente, propaga cookie e usa somente identidade validada", async () => {
  const app = ambiente();
  const resposta = await app.requisitar("confirmar", { codigo: "123456", id: "outra-pessoa" }, rascunho());
  assert.equal(resposta.status, 200);
  assert.equal(resposta.dados.etapa, "concluido");
  assert.deepEqual(app.chamadas.map(c => c.caminho), ["email-otp/verify-email", "get-session"]);
  assert.match(app.chamadas[1].cookies, /session_token=nova-sessao/);
  assert.equal(app.salvos[0].u.id, usuario.id);
  assert.match(resposta.headers["Set-Cookie"].at(-1), /Max-Age=0/i);
  assert.doesNotMatch(resposta.texto, /nova-sessao|segredo-nao-publico/);
});

test("código inválido, reutilizado ou expirado não libera perfil", async () => {
  const app = ambiente({ provedor: async () => ({ ok: false, status: 400, corpo: { code: "INVALID_OTP" }, cookies: [] }) });
  const resposta = await app.requisitar("confirmar", { codigo: "123456" }, rascunho());
  assert.equal(resposta.status, 400);
  assert.equal(app.salvos.length, 0);
});

test("sessão revogada, pendente ou de outro usuário nunca grava perfil", async () => {
  for (const valor of [null, dadosSessao({ ...usuario, emailVerified: false }), dadosSessao({ ...usuario, id: "usuario-b" })]) {
    const app = ambiente({ provedor: async () => aceito(valor) });
    const r = await app.requisitar("concluir", { id: usuario.id }, rascunho());
    assert.ok([401, 403].includes(r.status));
    assert.equal(app.salvos.length, 0);
  }
});

test("falha do perfil permite nova tentativa com sessão, sem reenviar cadastro nem reutilizar código", async () => {
  let tentativas = 0;
  const app = ambiente({ salvarPerfil: async () => { if (++tentativas === 1) throw new Error("banco privado"); } });
  assert.equal((await app.requisitar("confirmar", { codigo: "123456" }, rascunho())).status, 503);
  const estado = await app.requisitar("estado", undefined, rascunho());
  assert.equal(estado.dados.etapa, "concluir");
  const resultado = await app.requisitar("concluir", {}, rascunho());
  assert.equal(resultado.dados.etapa, "concluido");
  assert.equal(app.chamadas.filter(c => c.caminho === "sign-up/email").length, 0);
  assert.equal(app.chamadas.filter(c => c.caminho === "email-otp/verify-email").length, 1);
});

test("reenvio tem intervalo e resposta neutra confirmada pelo serviço", async () => {
  const app = ambiente();
  assert.equal((await app.requisitar("reenviar", { email: "ana@example.com" })).status, 200);
  const limitado = await app.requisitar("reenviar", { email: "ana@example.com" });
  assert.equal(limitado.status, 429);
  assert.equal(app.chamadas.length, 1);
  assert.ok(limitado.headers["Retry-After"]);
  const falha = ambiente({ provedor: async () => aceito({ success: false }) });
  assert.equal((await falha.requisitar("reenviar", { email: "ana@example.com" })).status, 503);
});

test("logout só limpa cadastro temporário após confirmação de revogação", async () => {
  const app = ambiente();
  const r = await app.requisitar("sair", {}, rascunho());
  assert.equal(r.dados.etapa, "saiu");
  assert.match(r.headers["Set-Cookie"][0], /Max-Age=0/i);
  const falha = ambiente({ provedor: async () => { throw new Error("rede"); } });
  const erro = await falha.requisitar("sair", {}, rascunho());
  assert.equal(erro.status, 503);
  assert.equal(erro.headers["Set-Cookie"], undefined);
});

test("adaptador oficial encaminha sessão viva sem cache, dados ou headers arbitrários", async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  let recebido;
  globalThis.fetch = async (url, opcoes) => {
    recebido = { url, opcoes };
    return Response.json(dadosSessao());
  };
  const r = await chamarNeon(config, "__Secure-neon-auth.session_token=sessao; __Secure-neon-auth.local.session_data=cache", "get-session");
  assert.equal(r.ok, true);
  assert.match(recebido.url, /disableCookieCache=true/);
  assert.match(recebido.url, /disableRefresh=true/);
  assert.equal(recebido.opcoes.headers.get("cookie"), "__Secure-neon-auth.session_token=sessao");
  assert.equal(recebido.opcoes.headers.get("origin"), config.origem);
});


test("verificação de e-mail bloqueia existente e normaliza sem criar conta", async () => {
  const emails = [];
  const app = ambiente({ emailCadastrado: async email => { emails.push(email); return true; } });
  const resposta = await app.requisitar("verificar-email", { email: " ANA@example.com " });
  assert.equal(resposta.status, 409);
  assert.ok(resposta.dados.campos.email);
  assert.deepEqual(emails, ["ana@example.com"]);
  assert.equal(app.chamadas.length, 0);
  assert.equal(resposta.headers["Cache-Control"], "no-store");
  assert.equal(resposta.headers["Set-Cookie"], undefined);
});
test("verificação libera somente e-mail disponível confirmado pelo banco", async () => {
  const app = ambiente({ emailCadastrado: async () => false });
  assert.equal((await app.requisitar("verificar-email", { email: "nova@example.com" })).dados.etapa, "email-disponivel");
  assert.equal((await app.requisitar("verificar-email", { email: "errado" })).status, 400);
  assert.equal((await app.requisitar("verificar-email", { email: "nova@example.com", id: "outra" })).status, 400);
  assert.equal((await app.requisitar("verificar-email", { email: "nova@example.com" }, "", { origin: "https://evil.example" })).status, 403);
  const falha = ambiente({ emailCadastrado: async () => { throw new Error("segredo"); } });
  const resposta = await falha.requisitar("verificar-email", { email: "nova@example.com" });
  assert.equal(resposta.status, 503);
  assert.doesNotMatch(resposta.texto, /segredo|email-disponivel/);
  const limitado = ambiente({ limitar: async () => false, emailCadastrado: async () => { throw new Error("não consultar"); } });
  assert.equal((await limitado.requisitar("verificar-email", { email: "nova@example.com" })).status, 429);
});

test("senha exige maiúscula, minúscula e número e mantém símbolos opcionais", () => {
  for (const senha of ["abcdefg1", "ABCDEFG1", "Abcdefgh", "Abcde1!"]) assert.ok(validarSenha(senha, senha));
  for (const senha of ["Abcdefg1", "Abcdefg1!", "Ábcdefg1"]) assert.equal(validarSenha(senha, senha), "");
  assert.ok(validarSenha("Abcdefg1", "Abcdefg2"));
});


test('confirmação sem rascunho não anuncia conta concluída sem perfil', async () => {
  const app = ambiente({ lerPerfil: async () => null });
  const resposta = await app.requisitar('confirmar', { email: 'ana@example.com', codigo: '123456' });
  assert.equal(resposta.status, 200);
  assert.equal(resposta.dados.etapa, 'perfil-pendente');
  assert.equal(app.salvos.length, 0);
});

test('estado distingue conta completa de identidade confirmada sem perfil', async () => {
  for (const perfil of [null, { id: usuario.id }]) {
    const app = ambiente({ lerPerfil: async () => perfil });
    const resposta = await app.requisitar('estado');
    assert.equal(resposta.status, 200);
    assert.equal(resposta.dados.etapa, perfil ? 'email-confirmado' : 'perfil-pendente');
  }
});

test('recuperação salva dados e aceite sem cadastrar identidade ou repetir código', async () => {
  const app = ambiente();
  const preparo = await app.requisitar('preparar', dados);
  const cookie = preparo.headers['Set-Cookie'][0].split(';')[0];
  const resposta = await app.requisitar('concluir', {}, cookie);
  assert.equal(resposta.status, 200);
  assert.equal(resposta.dados.etapa, 'concluido');
  assert.equal(app.salvos.length, 1);
  assert.equal(app.chamadas.some(c => ['sign-up/email', 'email-otp/verify-email'].includes(c.caminho)), false);
});

test('conclusão direta usa sessão confirmada e aceita primeiro nome', async () => {
  const app = ambiente();
  const resposta = await app.requisitar('completar-perfil', { ...dados, nome: 'Jonas' });
  assert.equal(resposta.status, 200);
  assert.equal(resposta.dados.etapa, 'concluido');
  assert.equal(app.salvos[0].u.id, usuario.id);
  assert.equal(app.salvos[0].r.nome, 'Jonas');
  assert.equal(app.salvos[0].r.email, usuario.email);
  assert.ok(app.salvos[0].r.aceitoEm);
});

test('conclusão recusa troca de conta, sessão ausente, não confirmada e falta de aceite', async () => {
  const app = ambiente();
  assert.equal((await app.requisitar('completar-perfil', { ...dados, email: 'outra@example.com' })).status, 409);
  assert.equal((await app.requisitar('completar-perfil', { ...dados, aceiteTermos: false })).status, 400);
  assert.equal(app.salvos.length, 0);
  for (const [corpo, status] of [[null, 401], [dadosSessao({ ...usuario, emailVerified: false }), 403]]) {
    const semAcesso = ambiente({ provedor: async () => aceito(corpo) });
    assert.equal((await semAcesso.requisitar('completar-perfil', dados)).status, status);
    assert.equal(semAcesso.salvos.length, 0);
  }
});

test('nome e telefone iguais não misturam identidades', async () => {
  const app = ambiente({ provedor: async () => aceito(dadosSessao({ ...usuario, id: 'usuario-b', email: 'outra@example.com' })) });
  const resposta = await app.requisitar('completar-perfil', { ...dados, email: 'outra@example.com' });
  assert.equal(resposta.status, 200);
  assert.equal(app.salvos[0].u.id, 'usuario-b');
  assert.equal(app.salvos[0].r.telefone, dados.telefone);
});
