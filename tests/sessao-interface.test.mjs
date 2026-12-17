import test from "node:test";
import assert from "node:assert/strict";

// Executa o módulo real com superfícies mínimas do navegador, sem salvar dados
// nem substituir as regras de sessão. As respostas HTTP são controladas no teste.
class Superficie extends EventTarget { hidden = false; }
const sucesso = () => Response.json({ autenticado: true, expiraEm: new Date(Date.now() + 300000).toISOString() });
const ausente = () => Response.json({ mensagem: "Entre novamente." }, { status: 401 });
const turno = () => new Promise(resolve => setImmediate(resolve));

test("ciclo de sessão da interface", async (t) => {
  const originais = Object.fromEntries(["window", "document", "location", "fetch", "BroadcastChannel"].map(k => [k, globalThis[k]]));
  let numero = 0;
  let canais = [];
  async function preparar(fetch) {
    globalThis.window = new Superficie();
    globalThis.document = new Superficie();
    globalThis.location = { pathname: "/pages/meus-dados.html", hash: "" };
    globalThis.fetch = fetch;
    canais = [];
    globalThis.BroadcastChannel = class { constructor() { canais.push(this); } postMessage(valor) { this.enviado = valor; } };
    return import(`../src/scripts/sessao.js?interface=${++numero}`);
  }
  function encerrar() { window.dispatchEvent(new Event("pagehide")); }
  t.after(() => { for (const [k,v] of Object.entries(originais)) { if (v === undefined) delete globalThis[k]; else globalThis[k] = v; } });

  await t.test("recarga consulta o servidor e compartilha somente a chamada em andamento", async () => {
    let resolver;
    let chamadas = 0;
    const app = await preparar(async (_, opcoes) => {
      chamadas++;
      assert.equal(opcoes.cache, "no-store");
      assert.equal(opcoes.credentials, "same-origin");
      return new Promise(r => { resolver = r; });
    });
    let estado;
    app.observarSessao(e => { estado = e; });
    const a = app.verificarSessao();
    const b = app.verificarSessao();
    assert.equal(a, b);
    assert.equal(chamadas, 1);
    assert.equal(estado.tipo, "verificando");
    resolver(sucesso());
    await a;
    assert.equal(estado.tipo, "autenticado");
    const nova = app.verificarSessao();
    assert.equal(chamadas, 2);
    assert.equal(estado.tipo, "verificando");
    resolver(ausente());
    await nova;
    assert.equal(estado.tipo, "visitante");
    encerrar();
  });

  await t.test("pagehide oculta acesso e resposta antiga não restaura sessão no histórico", async () => {
    let resolver;
    let chamadas = 0;
    const app = await preparar(async () => { chamadas++; return new Promise(r => { resolver = r; }); });
    let estado;
    app.observarSessao(e => { estado = e; });
    const antiga = app.verificarSessao();
    encerrar();
    resolver(sucesso());
    await antiga;
    assert.equal(estado.tipo, "verificando");
    window.dispatchEvent(new Event("pageshow"));
    assert.equal(chamadas, 2);
    resolver(ausente());
    await turno();
    assert.equal(estado.tipo, "visitante");
    encerrar();
  });

  await t.test("rede e 503 bloqueiam acesso sem afirmar sessão encerrada", async () => {
    for (const fetch of [async () => { throw new Error("rede"); }, async () => Response.json({ mensagem: "Indisponível" }, { status: 503 })]) {
      const app = await preparar(fetch);
      let estado;
      app.observarSessao(e => { estado = e; });
      await app.verificarSessao();
      assert.equal(estado.tipo, "erro");
      encerrar();
    }
  });

  await t.test("confirmação pendente permanece restrita e não se torna sessão autenticada", async () => {
    const app = await preparar(async () => Response.json({ mensagem: "Confirme", confirmacaoPendente: true }, { status: 403 }));
    let estado;
    app.observarSessao(e => { estado = e; });
    await app.verificarSessao();
    assert.equal(estado.tipo, "pendente");
    encerrar();
  });

  await t.test("logout bloqueia duplicidade, falha permite nova tentativa e sucesso avisa outras abas", async () => {
    let resolver;
    let chamadas = 0;
    const app = await preparar(async () => { chamadas++; return new Promise(r => { resolver = r; }); });
    let estado;
    app.observarSessao(e => { estado = e; });
    const falha = app.encerrarSessao();
    assert.equal(estado.tipo, "verificando");
    assert.equal(await app.encerrarSessao(), false);
    assert.equal(chamadas, 1);
    resolver(Response.json({ mensagem: "Revogação falhou" }, { status: 503 }));
    await assert.rejects(falha);
    assert.equal(estado.tipo, "erro");
    const sair = app.encerrarSessao();
    resolver(Response.json({ etapa: "saiu" }));
    assert.equal(await sair, true);
    assert.equal(estado.tipo, "visitante");
    assert.equal(canais[0].enviado, "revalidar");
    encerrar();
  });

  await t.test("troca de aba oculta acesso imediatamente e retorno consulta novamente", async () => {
    let chamadas = 0;
    const app = await preparar(async () => { chamadas++; return chamadas === 1 ? sucesso() : ausente(); });
    let estado;
    app.observarSessao(e => { estado = e; });
    await app.verificarSessao();
    document.hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    assert.equal(estado.tipo, "verificando");
    document.hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    await turno();
    assert.equal(estado.tipo, "visitante");
    assert.equal(chamadas, 2);
    encerrar();
  });

  await t.test('exclusão confirmada invalida resposta tardia e avisa outras abas', async () => {
    let resolver;
    const app = await preparar(() => new Promise(resolve => { resolver = resolve; }));
    let estado;
    app.observarSessao(e => { estado = e; });
    const pendente = app.verificarSessao();
    app.confirmarExclusaoLocal();
    assert.equal(estado.tipo, 'visitante');
    assert.equal(canais[0].enviado, 'revalidar');
    resolver(sucesso());
    await pendente;
    assert.equal(estado.tipo, 'visitante');
    encerrar();
  });

  await t.test("limite de expiração dispara revalidação sem interação", async (sub) => {
    sub.mock.timers.enable({ apis: ["setTimeout"] });
    let chamadas = 0;
    const app = await preparar(async () => {
      chamadas++;
      return chamadas === 1 ? Response.json({ autenticado: true, expiraEm: new Date(Date.now() + 1000).toISOString() }) : ausente();
    });
    let estado;
    app.observarSessao(e => { estado = e; });
    await app.verificarSessao();
    sub.mock.timers.tick(1001);
    await turno();
    assert.equal(chamadas, 2);
    assert.equal(estado.tipo, "visitante");
    encerrar();
  });
});
