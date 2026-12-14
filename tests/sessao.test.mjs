import test from "node:test";
import assert from "node:assert/strict";
import { criarHandlerCadastro } from "../server/cadastro.js";
import { destinoSeguro } from "../src/scripts/destinos-autenticacao.js";
import { validarLogin } from "../src/scripts/regras-sessao.js";
import { chamarNeon } from "../server/neon-auth.js";

const config = { origem: "https://burger.example", servico: "https://ep-teste.neonauth.neon.tech/neondb/auth", segredo: "b".repeat(64), local: false };
const usuario = { id: "usuario-a", email: "ana@example.com", emailVerified: true };
const sessao = (user = usuario, dias = 0) => ({ user, session: { userId: user.id, createdAt: new Date(Date.now() - dias * 86400000 - 1000).toISOString(), expiresAt: new Date(Date.now() + 86400000).toISOString() } });
const ok = (corpo, cookies = []) => ({ ok: true, status: 200, corpo, cookies });
const login = { email: " ANA@example.com ", senha: "senha anterior", destino: "/pages/meus-dados.html", id: "injetado" };
function ambiente(opcoes = {}) {
  const chamadas = [];
  const leituras = [];
  const limites = new Map();
  const handler = criarHandlerCadastro({
    configuracao: () => config, migracao: async () => {},
    limitar: async (_, categoria, chave, limite) => {
      const k = categoria + chave;
      const n = (limites.get(k) || 0) + 1;
      limites.set(k, n);
      return n <= limite;
    },
    lerPerfil: async (u) => { leituras.push(u); return { id: u.id, nome: "Ana Silva", telefone: null }; },
    provedor: async (_, cookies, caminho, dados) => {
      chamadas.push({ cookies, caminho, dados });
      if (caminho === "get-session") return ok(sessao());
      if (caminho === "sign-in/email") return ok({ token: "token-privado" }, ["__Secure-neon-auth.session_token=nova; Path=/; HttpOnly; Secure"]);
      return ok({ success: true });
    }, ...opcoes,
  });
  async function request(acao, corpo, headers = {}, method = corpo === undefined ? "GET" : "POST") {
    const req = { url: "/api/auth/" + acao, method, body: corpo, socket: { remoteAddress: "local" }, headers: { origin: config.origem, "x-osb-request": "1", "content-type": "application/json", cookie: "", ...headers } };
    const cabecalhos = {};
    let texto;
    const res = { setHeader: (k, v) => { cabecalhos[k] = v; }, end: (v) => { texto = v; } };
    await handler(req, res);
    return { status: res.statusCode, dados: JSON.parse(texto), texto, headers: cabecalhos };
  }
  return { request, chamadas, leituras };
}

test("login normaliza e-mail, preserva senha antiga e limita destinos a uma lista exata", () => {
  assert.deepEqual(validarLogin({ email: " ANA@example.com ", senha: "curta" }), { email: "ana@example.com", erros: {} });
  assert.ok(validarLogin({ email: "inválido", senha: "" }).erros.email);
  assert.ok(validarLogin({ email: usuario.email, senha: "x".repeat(129) }).erros.senha);
  for (const destino of ["https://evil.example", "//evil.example", "/\\evil.example", "%2f%2fevil.example", "/pages/meus-dados.html?destino=evil", "/pages/../evil", "/pages/editar-endereco.html?id=alheio", null]) assert.equal(destinoSeguro(destino), "/pages/minha-conta.html");
  for (const destino of ["/pages/meus-dados.html", "/pages/enderecos.html", "/pages/editar-endereco.html", "/pages/programa-fidelidade.html#meus-pontos"]) assert.equal(destinoSeguro(destino), destino);
});

test("entrada exige sessão viva após login, propaga cookie e não retorna credenciais", async () => {
  const app = ambiente();
  const r = await app.request("entrar", login);
  assert.equal(r.status, 200);
  assert.equal(r.dados.destino, login.destino);
  assert.equal(r.dados.autenticado, true);
  assert.deepEqual(app.chamadas.map(c => c.caminho), ["sign-in/email", "get-session"]);
  assert.deepEqual(app.chamadas[0].dados, { email: usuario.email, password: login.senha, rememberMe: false });
  assert.match(app.chamadas[1].cookies, /session_token=nova/);
  assert.equal(r.headers["Cache-Control"], "no-store");
  assert.doesNotMatch(r.texto, /token-privado|session_token|senha anterior|usuario-a/);
  const externo = await app.request("entrar", { ...login, destino: "https://evil.example" });
  assert.equal(externo.dados.destino, "/pages/minha-conta.html");
});

test("erros de credenciais são neutros e confirmação pendente não concede acesso", async () => {
  for (const status of [400, 401, 403, 422]) {
    const app = ambiente({ provedor: async () => ({ ok: false, status, corpo: { message: "usuário secreto" }, cookies: [] }) });
    const r = await app.request("entrar", login);
    assert.equal(r.status, 401);
    assert.match(r.dados.mensagem, /E-mail ou senha incorretos/);
    assert.doesNotMatch(r.texto, /secreto/);
  }
  const pendente = ambiente({ provedor: async () => ({ ok: false, status: 403, corpo: { code: "EMAIL_NOT_VERIFIED" }, cookies: [] }) });
  const r = await pendente.request("entrar", login);
  assert.equal(r.status, 403);
  assert.equal(r.dados.confirmacaoPendente, true);
});

test("sessão ausente, revogada, expirada ou não confirmada bloqueia API antes do perfil", async () => {
  for (const [corpo, status] of [[null, 401], [sessao(usuario, 8), 401], [sessao({ ...usuario, emailVerified: false }), 403]]) {
    const app = ambiente({ provedor: async () => ok(corpo) });
    assert.equal((await app.request("conta")).status, status);
    assert.equal((await app.request("sessao")).status, status);
    assert.equal(app.leituras.length, 0);
  }
});

test("identidade vem do provedor e recursos pessoais alheios retornam 404", async () => {
  const app = ambiente();
  const r = await app.request("conta", undefined, { "x-user-id": "usuario-b" });
  assert.equal(r.status, 200);
  assert.equal(r.dados.email, usuario.email);
  assert.equal(app.leituras[0].id, usuario.id);
  assert.equal(r.headers["Cache-Control"], "no-store");
  assert.equal((await app.request("conta?user_id=usuario-b")).status, 404);
  const alheio = ambiente({ lerPerfil: async () => ({ id: "usuario-b", nome: "Privado" }) });
  const negado = await alheio.request("conta");
  assert.equal(negado.status, 404);
  assert.doesNotMatch(negado.texto, /Privado/);
});

test("rede, resposta inválida e indisponibilidade não são interpretadas como logout", async () => {
  for (const provedor of [async () => { throw new Error("cookie=secreto"); }, async () => ok({}), async () => ({ ok: false, status: 500, corpo: {}, cookies: [] })]) {
    const app = ambiente({ provedor });
    for (const acao of ["sessao", "conta"]) {
      const r = await app.request(acao);
      assert.equal(r.status, 503);
      assert.doesNotMatch(r.texto, /secreto/);
    }
  }
  const revogada = ambiente({ provedor: async () => ({ ok: false, status: 401, corpo: {}, cookies: [] }) });
  assert.equal((await revogada.request("sessao")).status, 401);
});

test("login valida servidor, CSRF, métodos e limite compartilhado antes do provedor", async () => {
  const app = ambiente();
  assert.equal((await app.request("entrar", { email: "x", senha: "" })).status, 400);
  assert.equal((await app.request("entrar", login, { origin: "https://evil.example" })).status, 403);
  assert.equal((await app.request("entrar", login, { "x-osb-request": "" })).status, 403);
  assert.equal((await app.request("sair", {}, { origin: "https://evil.example" })).status, 403);
  assert.equal((await app.request("conta", undefined, { "sec-fetch-site": "cross-site" })).status, 403);
  assert.equal((await app.request("sessao", {}, {}, "POST")).status, 405);
  assert.equal((await app.request("entrar")).status, 405);
  assert.equal(app.chamadas.length, 0);
  for (let i = 0; i < 10; i++) assert.equal((await app.request("entrar", login)).status, 200);
  const r = await app.request("entrar", login);
  assert.equal(r.status, 429);
  assert.ok(r.headers["Retry-After"]);
  assert.equal(app.chamadas.filter(c => c.caminho === "sign-in/email").length, 10);
});

test("logout exige confirmação, expira cookie e sessão revogada é negada em nova chamada", async () => {
  let ativa = true;
  const app = ambiente({ provedor: async (_, cookies, caminho) => {
    if (caminho === "sign-out") { ativa = false; return ok({ success: true }); }
    return ok(ativa ? sessao() : null);
  } });
  assert.equal((await app.request("conta")).status, 200);
  const saiu = await app.request("sair", {});
  assert.equal(saiu.dados.etapa, "saiu");
  assert.match(saiu.headers["Set-Cookie"].at(-1), /session_token=;.*Max-Age=0/i);
  assert.equal((await app.request("conta")).status, 401);
  for (const provedor of [async () => ok({ success: false }, ["osb_neon_session=; Max-Age=0"]), async () => ({ ok: false, status: 500, corpo: {}, cookies: ["osb_neon_session=; Max-Age=0"] }), async () => { throw new Error("rede"); }]) {
    const falha = await ambiente({ provedor }).request("sair", {});
    assert.equal(falha.status, 503);
    assert.equal(falha.headers["Set-Cookie"], undefined);
  }
});

test("adaptador oficial encaminha login e logout sem credenciais em JSON público", async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  const chamadas = [];
  globalThis.fetch = async (url, opcoes) => {
    chamadas.push({ url, opcoes });
    return Response.json({ success: true }, { headers: { "set-cookie": "__Secure-neon-auth.session_token=abc; Path=/; Max-Age=600" } });
  };
  const entrada = await chamarNeon(config, "", "sign-in/email", { email: usuario.email, password: "senha antiga", rememberMe: false });
  assert.equal(entrada.ok, true);
  assert.match(chamadas[0].url, /sign-in\/email$/);
  assert.equal(JSON.parse(chamadas[0].opcoes.body).password, "senha antiga");
  assert.match(entrada.cookies[0], /HttpOnly/);
  await chamarNeon(config, "__Secure-neon-auth.session_token=abc", "sign-out", {});
  assert.match(chamadas[1].url, /sign-out$/);
  assert.equal(chamadas[1].opcoes.headers.get("cookie"), "__Secure-neon-auth.session_token=abc");
});


test("atualização autoriza pela sessão, recusa identidade e email e preserva campos permitidos", async () => {
  const gravacoes = [];
  const app = ambiente({ atualizarPerfil: async (u, dados) => { gravacoes.push({ u, dados }); return { id: u.id }; } });
  const dados = { nome: "Ana Silva", telefone: "(22) 99999-8888", ofertas: false };
  assert.equal((await app.request("atualizar-conta", dados)).dados.etapa, "perfil-salvo");
  assert.equal(gravacoes[0].u.id, usuario.id);
  assert.deepEqual(gravacoes[0].dados, { nome: "Ana Silva", telefone: "22999998888", ofertas: false });
  for (const invalido of [{ ...dados, id: "outro" }, { ...dados, email: "outro@example.com" }, { ...dados, nome: "A" }, { ...dados, telefone: "" }, { ...dados, telefone: null }, { ...dados, ofertas: "false" }]) {
    assert.equal((await app.request("atualizar-conta", invalido)).status, 400);
  }
  assert.equal((await app.request("atualizar-conta", dados, { origin: "https://evil.example" })).status, 403);
  assert.equal(gravacoes.length, 1);
  const visitante = ambiente({ provedor: async () => ok(null), atualizarPerfil: async () => { throw new Error("Não deveria gravar"); } });
  assert.equal((await visitante.request("atualizar-conta", dados)).status, 401);
  const alheio = ambiente({ atualizarPerfil: async () => ({ id: "outro" }) });
  assert.equal((await alheio.request("atualizar-conta", dados)).status, 404);
  const falha = ambiente({ atualizarPerfil: async () => { throw new Error("segredo"); } });
  const resposta = await falha.request("atualizar-conta", dados);
  assert.equal(resposta.status, 503);
  assert.doesNotMatch(resposta.texto, /segredo/);
});


test("endereços usam identidade da sessão, recusam proprietário no corpo e bloqueiam CSRF", async () => {
  const operacoes=[];
  const app=ambiente({operarEnderecos:async (u,acao,dados)=> {operacoes.push({u,acao,dados});return [];}});
  const lista=await app.request('enderecos');
  assert.equal(lista.status,200);
  assert.deepEqual(lista.dados,{enderecos:[]});
  assert.equal(operacoes[0].u.id,usuario.id);
  const dados={destinatario:'Ana',cep:'28940000',rua:'Rua A',numero:'10',complemento:'',bairro:'Centro',cidade:'São Pedro',uf:'RJ',referencia:'',padrao:true};
  assert.equal((await app.request('salvar-endereco',dados)).status,200);
  assert.equal((await app.request('salvar-endereco',{...dados,user_id:'alheio'})).status,400);
  assert.equal((await app.request('salvar-endereco',{...dados,cep:'123'})).status,400);
  assert.equal((await app.request('excluir-endereco',{id:'invalido'})).status,400);
  assert.equal((await app.request('salvar-endereco',dados,{origin:'https://evil.example'})).status,403);
  const semSessao=ambiente({provedor:async()=>ok(null),operarEnderecos:async()=>assert.fail('não deve consultar')});
  assert.equal((await semSessao.request('enderecos')).status,401);
  assert.equal((await semSessao.request('salvar-endereco',dados)).status,401);
});
