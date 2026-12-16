import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, access, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { securityHeaders } from "../server/cabecalhos.js";

test("build limpa arquivos antigos e publica somente conteúdo público com SEO opcional", async () => {
  const executar = (url, ambiente = "production") => execFileSync(process.execPath, ["scripts/gerar-site.js"], {
    env: { ...process.env, PUBLIC_SITE_URL: url, VERCEL_ENV: ambiente }, encoding: "utf8",
  });
  await mkdir("dist", { recursive: true });
  await writeFile("dist/arquivo-obsoleto.txt", "antigo");
  executar("");
  await assert.rejects(access("dist/arquivo-obsoleto.txt"));
  for (const caminho of [".env.local", "server", "scripts", "tests"]) await assert.rejects(access(`dist/${caminho}`));
  assert.match(await readFile("dist/index.html", "utf8"), /noindex/);
  assert.match(await readFile("dist/robots.txt", "utf8"), /Disallow: \/\s*$/);
  try {
    // Domínio reservado para teste: não é usado no site real.
    executar("https://burger.example");
    const html = await readFile("dist/index.html", "utf8");
    assert.match(html, /rel="canonical" href="https:\/\/burger\.example\/"/);
    assert.match(html, /property="og:title"/);
    assert.doesNotMatch(html, /noindex/);
    for (const page of ["login", "carrinho", "administracao"]) assert.match(await readFile(`dist/pages/${page}.html`, "utf8"), /noindex/);
    const mapa = await readFile("dist/sitemap.xml", "utf8");
    assert.doesNotMatch(mapa, /login|carrinho|administracao/);
    assert.match(mapa, /pages\/cardapio.html/);
    executar("https://burger.example", "preview");
    assert.match(await readFile("dist/index.html", "utf8"), /noindex/);
    await assert.rejects(access("dist/sitemap.xml"));
  } finally {
    // Não deixa o domínio de teste nos arquivos gerados.
    executar("");
  }
});

test("hospedagem e servidor local compartilham os cabeçalhos de segurança", async () => {
  const vercel = JSON.parse(await readFile("vercel.json", "utf8"));
  assert.deepEqual(Object.fromEntries(vercel.headers[0].headers.map(({ key, value }) => [key, value])), securityHeaders);
  assert.match(securityHeaders["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.match(securityHeaders["Content-Security-Policy"], /object-src 'none'/);
});
