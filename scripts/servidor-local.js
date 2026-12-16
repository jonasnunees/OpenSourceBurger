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

const raiz = await realpath(process.cwd());
const tipos = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json",
  ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon",
};

// A mesma rota funciona localmente e como função na Vercel.
// A lista de caminhos públicos impede baixar credenciais ou código do backend.
const servidor = createServer(async (requisicao, resposta) => {
  for (const [name, value] of Object.entries(securityHeaders)) resposta.setHeader(name, value);
  try {
    const caminho = decodeURIComponent(new URL(requisicao.url, "http://localhost").pathname);
    if(caminho==='/api/atendimento') return atendimento(requisicao,resposta);
    if(caminho==='/api/entrega') return entrega(requisicao,resposta);
    if(caminho==='/api/premios') return premios(requisicao,resposta);
    if(caminho==='/api/cep') return cep(requisicao,resposta);
    if (caminho.startsWith("/api/auth/")) {
      await cadastro(requisicao, resposta);
      return;
    }
    if (caminho === "/api/produtos") {
      await listarProdutos(requisicao, resposta);
      return;
    }
    if (caminho === "/api/conexao") {
      await verificarConexao(requisicao, resposta);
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
  } catch {
    resposta.writeHead(404).end();
  }
});

// O acesso fica no próprio computador; PORT permite evitar uma porta ocupada.
servidor.listen(Number(process.env.PORT ?? 3000), "127.0.0.1", () => {
  console.log(`Projeto disponível em http://127.0.0.1:${servidor.address().port}`);
});
