import { cp, mkdir } from "node:fs/promises";

// Somente estes arquivos públicos vão para a hospedagem estática.
// server/, scripts/ e .env.local nunca fazem parte do site publicado.
await mkdir("dist", { recursive: true });
for (const caminho of ["index.html", "pages", "src"]) {
  await cp(caminho, `dist/${caminho}`, { recursive: true });
}
console.log("Site gerado em dist/.");
