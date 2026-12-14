// Ambiente exclusivo de testes de interface. Não acessa o Neon ou o banco,
// não envia e-mails e não deve ser publicado. Use apenas dados fictícios.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, sep, extname } from "node:path";
import { randomUUID } from "node:crypto";
import { criarHandlerCadastro } from "../../server/cadastro.js";
import { securityHeaders } from "../../server/cabecalhos.js";
const sessoes = new Map();
const ok = (corpo, cookies = []) => ({ ok: true, status: 200, corpo, cookies });
let origem;
const handler = criarHandlerCadastro({
  configuracao: () => ({ origem, local: true, segredo: "b".repeat(64) }),
  migracao: async () => {}, limitar: async () => true,
  lerPerfil: async (u) => ({ id: u.id, nome: u.id === "ana" ? "Ana Teste" : "Bia Teste", telefone: null }),
  provedor: async (_, cookies, caminho, dados) => {
    const token = cookies.match(/(?:^|;\s*)osb_neon_session=([^;]+)/)?.[1];
    if (caminho === "get-session") return ok(sessoes.get(token) ?? null);
    if (caminho === "sign-out") {
      sessoes.delete(token);
      return ok({ success: true });
    }
    if (caminho === "sign-in/email") {
      if (dados.email === "pendente@example.test") return { ok: false, status: 403, corpo: { code: "EMAIL_NOT_VERIFIED" }, cookies: [] };
      if (dados.password !== "senha de teste" || !["ana@example.test", "bia@example.test"].includes(dados.email)) return { ok: false, status: 401, corpo: {}, cookies: [] };
      const id = dados.email.split("@")[0];
      const user = { id, email: dados.email, emailVerified: true };
      const session = { userId: id, createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 3600000).toISOString() };
      const novo = randomUUID();
      sessoes.set(novo, { user, session });
      return ok({ token: novo }, [`osb_neon_session=${novo}; Path=/; HttpOnly; SameSite=Lax`]);
    }
    return { ok: false, status: 404, corpo: {}, cookies: [] };
  },
});
const raiz = resolve(".");
const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp" };
const server = createServer(async (req, res) => {
  for (const [k,v] of Object.entries(securityHeaders)) res.setHeader(k,v);
  res.setHeader("Cache-Control", "no-store");
  if (req.url.startsWith("/api/auth/")) return handler(req, res);
  try {
    const nome = decodeURIComponent(new URL(req.url, origem).pathname);
    if (!(nome === "/index.html" || nome.startsWith("/pages/") || nome.startsWith("/src/"))) throw new Error();
    const caminho = resolve(raiz, "." + nome);
    if (!caminho.startsWith(raiz + sep)) throw new Error();
    const corpo = await readFile(caminho);
    res.writeHead(200, { "Content-Type": (tipos[extname(caminho)] || "application/octet-stream") + (/[.](html|js|css)$/.test(caminho) ? "; charset=utf-8" : "") });
    res.end(corpo);
  } catch { res.writeHead(404).end(); }
});
server.listen(0, "127.0.0.1", () => {
  origem = `http://127.0.0.1:${server.address().port}`;
  console.log(`TESTE COM PROVEDOR SIMULADO: ${origem}/pages/minha-conta.html`);
});
