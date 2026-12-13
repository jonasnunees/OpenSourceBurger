import test from "node:test";
import assert from "node:assert/strict";
import { obterUrlBanco } from "../server/ambiente.js";
import { criarVerificador } from "../api/conexao.js";

const segura = "postgresql://osb_api:senha-ficticia@ep-teste-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require";

test("rejeita conexão insegura, proprietário e configuração ausente sem divulgar segredos", () => {
  for (const valor of ["", "invalida", segura.replace("osb_api", "neondb_owner"),
    segura.replace("sslmode=require", "sslmode=disable"), segura.replace(".neon.tech", ".exemplo.com")]) {
    assert.throws(() => obterUrlBanco(valor), (erro) =>
      !erro.message.includes("senha-ficticia") && erro.message.includes("Configure DATABASE_URL"));
  }
  assert.equal(obterUrlBanco(segura), segura);
});

// Substitui somente a operação de banco: as respostas HTTP reais são verificadas
// sem depender de rede e sem executar comandos de gravação.
async function executar(metodo, verificar) {
  const resposta = { headers: {}, setHeader(nome, valor) { this.headers[nome] = valor; },
    end(corpo) { this.corpo = JSON.parse(corpo); } };
  await criarVerificador(verificar)({ method: metodo }, resposta);
  return resposta;
}

test("resposta pública não expõe configuração nem erros internos", async () => {
  const sucesso = await executar("GET", async () => ({ segredo: segura }));
  assert.equal(sucesso.statusCode, 200);
  assert.deepEqual(sucesso.corpo, { dados: { conectado: true } });
  assert.equal(sucesso.headers["Cache-Control"], "no-store");
  const falha = await executar("GET", async () => { throw new Error(segura); });
  assert.equal(falha.statusCode, 503);
  assert.ok(!JSON.stringify(falha).includes("senha-ficticia"));
});

test("métodos de gravação são rejeitados antes de consultar o banco", async () => {
  const resposta = await executar("POST", () => { assert.fail("Não deveria consultar o banco"); });
  assert.equal(resposta.statusCode, 405);
  assert.equal(resposta.headers.Allow, "GET");
});
