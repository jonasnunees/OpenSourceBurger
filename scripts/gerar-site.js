/** @file Gera a pasta pública local e os metadados de indexação usados na Vercel. */
import { verificarCodificacao } from './verificar-codificacao.js';
import { cp, mkdir, rm, readFile, writeFile, readdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const destino = resolve(raiz, "dist");
// O alvo absoluto é validado antes da limpeza recursiva.
if (destino !== resolve(raiz, "dist")) throw new Error("Destino de build inválido.");
// A mesma lista exclui páginas do sitemap e orienta os robôs de busca.
// A autorização continua sendo responsabilidade do servidor.
const paginasPrivadas = new Set([
  "pages/administracao.html",
  "pages/finalizar-pedido.html",
  "pages/login.html",
  "pages/cadastro.html",
  "pages/confirmar-email.html",
  "pages/recuperar-senha.html",
  "pages/redefinir-senha.html",
  "pages/carrinho.html",
  "pages/minha-conta.html",
  "pages/meus-dados.html",
  "pages/enderecos.html",
  "pages/editar-endereco.html",
  "pages/meus-cupons.html",
  "pages/meus-pedidos.html",
]);

/**
 * Ignora a origem em previews e evita imprimir a entrada em erros de URL.
 * @returns {URL|undefined} Origem pública ou ausência de indexação.
 * @throws {Error} Se a origem configurada não for HTTPS sem caminho e credenciais.
 */
function obterOrigem() {
  const origem = process.env.PUBLIC_SITE_URL;
  if (!origem || process.env.VERCEL_ENV === "preview") return;
  const url = URL.canParse(origem) ? new URL(origem) : null;
  if (!url || url.protocol !== "https:" || url.username || url.password ||
      url.search || url.hash || url.pathname !== "/") {
    throw new Error("PUBLIC_SITE_URL deve ser a origem HTTPS pública, sem caminho, parâmetros ou credenciais.");
  }
  return url;
}

/**
 * Protege URLs em atributos HTML e no conteúdo XML do sitemap.
 * @param {string} valor URL serializada.
 * @returns {string} Texto com entidades para os caracteres reservados.
 */
function escaparUrl(valor) {
  return valor.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

const base = obterOrigem();
await verificarCodificacao();
await rm(destino, { recursive: true, force: true });
await mkdir(destino, { recursive: true });
for (const caminho of ["index.html", "pages", "src"]) {
  await cp(resolve(raiz, caminho), resolve(destino, caminho), { recursive: true });
}
const arquivos = await readdir(resolve(destino, "pages"));
const pages = ["index.html", ...arquivos.filter((p) => p.endsWith(".html")).map((p) => "pages/" + p)];
const urls = [];
for (const page of pages) {
  const file = resolve(destino, page);
  let html = await readFile(file, "utf8");
  const privatePage = paginasPrivadas.has(page);
  if (!base && !html.includes('name="robots"')) html = html.replace("</head>", '  <meta name="robots" content="noindex, nofollow">\n  </head>');
  if (base && !privatePage) {
    const url = new URL(page === "index.html" ? "/" : page, base).href;
    urls.push(url);
    const title = html.match(/<title>(.*?)<\/title>/s)?.[1];
    const description = html.match(/name="description"\s+content="([^"]+)"/s)?.[1];
    if (!title || !description) throw new Error(`Título ou descrição ausente em ${page}.`);
    html = html.replace("</head>", `  <link rel="canonical" href="${escaparUrl(url)}">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="pt_BR">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${escaparUrl(url)}">
    <meta property="og:image" content="${escaparUrl(new URL("src/assets/images/logo.webp", base).href)}">
    <meta property="og:image:alt" content="Open Source Burger">
    <meta name="twitter:card" content="summary">
  </head>`);
  }
  await writeFile(file, html);
}
// Sem uma origem definitiva, a saída inteira fica fora da indexação.
let robots = "User-agent: *\nDisallow: /\n";
if (base) {
  const restricoes = Array.from(paginasPrivadas, (pagina) => `Disallow: /${pagina}`);
  robots = [
    "User-agent: *",
    ...restricoes,
    "Disallow: /api/",
    `Sitemap: ${new URL("sitemap.xml", base).href}`,
    "",
  ].join("\n");

  const entradas = urls.map((url) => `<url><loc>${escaparUrl(url)}</loc></url>`);
  const mapa = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    entradas.join("") + "</urlset>\n";
  await writeFile(resolve(destino, "sitemap.xml"), mapa);
}
await writeFile(resolve(destino, "robots.txt"), robots);
console.log("Site gerado em dist/." + (base ? " SEO configurado." : " Demonstração sem indexação: configure PUBLIC_SITE_URL para publicar na busca."));
