import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

test("servidor bloqueia caminhos privados, métodos de gravação e protege respostas públicas", async (t) => {
  const servidor = spawn(process.execPath, ["scripts/servidor-local.js"], { env: { ...process.env, PORT: "0" }, stdio: ["ignore", "pipe", "pipe"] });
  t.after(() => servidor.kill());
  const url = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Servidor não iniciou.")), 10000);
    servidor.once("error", reject);
    servidor.stdout.on("data", (chunk) => {
      const encontrado = chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
      if (encontrado) { clearTimeout(timeout); resolve(encontrado[0]); }
    });
  });
  const inicio = await fetch(url);
  assert.equal(inicio.status, 200);
  assert.match(inicio.headers.get("Content-Security-Policy"), /frame-ancestors 'none'/);
  for (const caminho of ["/.env.local", "/server/banco.js", "/src/../server/banco.js", "/pages/%2e%2e%5c.env.local"]) {
    assert.equal((await fetch(url + caminho)).status, 404, caminho);
  }
  for (const caminho of ["/api/produtos", "/api/conexao"]) assert.equal((await fetch(url + caminho, { method: "POST" })).status, 405);
  const cabecalho = await fetch(url, { method: "HEAD" });
  assert.equal(cabecalho.status, 200);
  assert.equal(await cabecalho.text(), "");
});
