import test from "node:test";
import assert from "node:assert/strict";
import { carregarProdutos, prepararCatalogo } from "../src/scripts/catalogo-remoto.js";
import { readSelection, saveSelection } from "../src/scripts/selecao-pedido.js";
import { criarRotaProdutos } from "../api/produtos.js";

const produto = { id: "lanche", name: "Lanche", categoryId: "artesanais",
  description: "Descrição", price: 2500, available: true, optionGroups: [] };

test("carrega preços remotos e exclui produtos indisponíveis", async () => {
  const produtos = await carregarProdutos(async () => Response.json({ dados: [produto,
    { ...produto, id: "retirado", available: false }] }));
  assert.deepEqual(produtos, [produto]);
  const catalogo = prepararCatalogo([...produtos,
    { ...produto, id: "oferta", categoryId: "promotions" }], ["artesanais"]);
  assert.deepEqual(catalogo, [produto]);
});

test("falhas da API e conteúdo inválido não usam catálogo local", async () => {
  await assert.rejects(carregarProdutos(async () => new Response("", { status: 503 })));
  await assert.rejects(carregarProdutos(async () => Response.json({ dados: {} })));
  await assert.rejects(carregarProdutos(async () => Response.json({ dados: [produto, produto] })));
});

test("restaurar seleção recalcula preço pelo banco e remove produto ausente", () => {
  saveSelection([{ productId: "lanche", price: 1, quantity: 2, selections: {} },
    { productId: "excluido", price: 1, quantity: 1, selections: {} }]);
  const selecao = readSelection([produto]);
  assert.equal(selecao.length, 1);
  assert.equal(selecao[0].price, 2500);
  assert.equal(selecao[0].quantity, 2);
});

test("API aceita somente leitura e não divulga detalhes em falhas", async () => {
  async function executar(method, listar) {
    const resposta = { headers: {}, setHeader(chave, valor) { this.headers[chave] = valor; },
      end(corpo) { this.corpo = JSON.parse(corpo); } };
    await criarRotaProdutos(listar)({ method }, resposta);
    return resposta;
  }
  const sucesso = await executar("GET", async () => [produto]);
  assert.equal(sucesso.statusCode, 200);
  assert.deepEqual(sucesso.corpo, { dados: [produto] });
  const falha = await executar("GET", async () => { throw new Error("segredo de conexão"); });
  assert.equal(falha.statusCode, 503);
  assert.ok(!JSON.stringify(falha).includes("segredo"));
  const bloqueado = await executar("POST", () => assert.fail("Não executar consulta"));
  assert.equal(bloqueado.statusCode, 405);
});

test("diagnóstico de falhas registra somente evento e duração", async () => {
  const eventos = [];
  const resposta = { setHeader() {}, end() {} };
  const handler = criarRotaProdutos(async () => { throw new Error("senha-confidencial"); }, (evento) => eventos.push(evento));
  await handler({ method: "GET" }, resposta);
  assert.equal(eventos[0].evento, "catalogo_indisponivel");
  assert.ok(eventos[0].duracaoMs >= 0);
  assert.deepEqual(Object.keys(eventos[0]).sort(), ["duracaoMs", "evento"]);
  assert.ok(!JSON.stringify(eventos).includes("senha-confidencial"));
});
