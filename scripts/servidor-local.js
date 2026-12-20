/** @file Serve somente arquivos públicos e encaminha as APIs no endereço local. */
import { securityHeaders } from "../server/cabecalhos.js";
import { createServer } from "node:http";
import { readFile, realpath } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import verificarConexao from "../api/conexao.js";
import listarProdutos from "../api/produtos.js";
import cadastro from "../server/cadastro.js";
import atendimento from '../api/atendimento.js';
import entrega from '../api/entrega.js';
import premios from '../api/premios.js';
import cep from '../api/cep.js';

import { fileURLToPath } from "node:url";

const raiz = await realpath(fileURLToPath(new URL("../", import.meta.url)));
const rotas = new Map([
  ["/api/atendimento", atendimento],
  ["/api/entrega", entrega],
  ["/api/premios", premios],
  ["/api/cep", cep],
  ["/api/produtos", listarProdutos],
  ["/api/conexao", verificarConexao],
]);
const tipos = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json",
  ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon",
};

// A mesma rota funciona localmente e como função na Vercel.
// A lista de caminhos públicos impede baixar credenciais ou código do backend.
/**
 * Aguarda cada API para tratar também falhas assíncronas sem expor detalhes internos.
 * @param {import("node:http").IncomingMessage} requisicao Pedido recebido.
 * @param {import("node:http").ServerResponse} resposta Resposta HTTP local.
 * @returns {Promise<void>} Conclusão do atendimento.
 */
async function responder(requisicao, resposta) {
  for (const [name, value] of Object.entries(securityHeaders)) resposta.setHeader(name, value);
  try {
    const caminho = decodeURIComponent(new URL(requisicao.url, "http://localhost").pathname);
    const api = caminho.startsWith("/api/auth/") ? cadastro : rotas.get(caminho);
    if (api) {
      await api(requisicao, resposta);
      return;
    }
    if (!["GET", "HEAD"].includes(requisicao.method)) {
      resposta.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    const relativo = caminho === "/" ? "index.html" : caminho.slice(1);
    if (!/^(index\.html$|pages\/|src\/)/.test(relativo) ||
        relativo.split("/").some((parte) => parte.startsWith("."))) {
      resposta.writeHead(404).end();
      return;
    }
    // Resolve também links simbólicos antes de verificar o destino efetivo.
    const arquivo = await realpath(resolve(raiz, relativo));
    const publico = arquivo === resolve(raiz, "index.html") ||
      ["pages", "src"].some((pasta) => arquivo.startsWith(resolve(raiz, pasta) + sep));
    if (!publico) {
      resposta.writeHead(404).end();
      return;
    }
    const dados = await readFile(arquivo);
    resposta.writeHead(200, {
      "Content-Type": tipos[extname(arquivo)] ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store",
    });
    resposta.end(requisicao.method === "HEAD" ? undefined : dados);
  } catch (erro) {
    if (resposta.headersSent) return resposta.destroy();
    const ausente = erro instanceof URIError || ["ENOENT", "ENOTDIR", "EISDIR"].includes(erro?.code);
    if (!ausente) console.error("Falha interna ao atender uma requisição local.");
    resposta.writeHead(ausente ? 404 : 500).end();
  }
}

const servidor = createServer(responder);
servidor.on("error", (erro) => {
  console.error(erro.code === "EADDRINUSE"
    ? "Porta em uso. Escolha outra porta em PORT."
    : "Não foi possível iniciar o servidor local.");
  process.exitCode = 1;
});

// O acesso fica no próprio computador; PORT permite evitar uma porta ocupada.
servidor.listen(Number(process.env.PORT ?? 3000), "127.0.0.1", () => {
  console.log(`Projeto disponível em http://127.0.0.1:${servidor.address().port}`);
});
