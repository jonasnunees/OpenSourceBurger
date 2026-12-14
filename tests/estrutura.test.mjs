import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { execFileSync } from "node:child_process";

test("páginas mantêm idioma, título, descrição, um h1 e referências locais válidas", async () => {
  const pages = ["index.html", ...(await readdir("pages")).filter((p) => p.endsWith(".html")).map((p) => `pages/${p}`)];
  const titles = new Set();
  for (const page of pages) {
    const html = await readFile(page, "utf8");
    assert.match(html, /<html[^>]+lang="pt-BR"/, page);
    assert.equal([...html.matchAll(/<h1[ >]/g)].length, 1, page);
    assert.match(html, /name="description"/, page);
    assert.match(html, /class="skip-link"/, page);
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    assert.ok(!titles.has(title), page);
    titles.add(title);
    for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|#|mailto:|tel:|data:)/.test(link)) continue;
      await access(resolve(dirname(page), link.split(/[?#]/)[0]));
    }
  }
});

test("todos os módulos públicos e do servidor têm sintaxe válida", async () => {
  for (const directory of ["src/scripts", "src/components", "src/config", "server", "api", "scripts"]) {
    for (const file of await readdir(directory)) {
      if (file.endsWith(".js")) execFileSync(process.execPath, ["--check", `${directory}/${file}`]);
    }
  }
});
