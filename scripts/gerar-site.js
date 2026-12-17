import { verificarCodificacao } from './verificar-codificacao.js';
import { cp, mkdir, rm, readFile, writeFile, readdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const destino = resolve(raiz, "dist");
// O alvo absoluto é validado antes da limpeza recursiva.
if (destino !== resolve(raiz, "dist")) throw new Error("Destino de build inválido.");
// Previews não devem disputar indexação com o domínio definitivo.
const configured = process.env.VERCEL_ENV === "preview" ? undefined : process.env.PUBLIC_SITE_URL;
let base;
if (configured) {
  base = new URL(configured);
  if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash || base.pathname !== "/") {
    throw new Error("PUBLIC_SITE_URL deve ser a origem HTTPS pública, sem caminho, parâmetros ou credenciais.");
  }
}
await verificarCodificacao();
await rm(destino, { recursive: true, force: true });
await mkdir(destino, { recursive: true });
for (const caminho of ["index.html", "pages", "src"]) {
  await cp(resolve(raiz, caminho), resolve(destino, caminho), { recursive: true });
}
const pages = ["index.html", ...(await readdir(resolve(destino, "pages"))).filter((p) => p.endsWith(".html")).map((p) => "pages/" + p)];
const urls = [];
const escape = (value) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
for (const page of pages) {
  const file = resolve(destino, page);
  let html = await readFile(file, "utf8");
  const privatePage = /pages\/(administracao|finalizar-pedido|login|cadastro|confirmar-email|carrinho|minha-conta|meus-dados|enderecos|editar-endereco|meus-cupons|meus-pedidos|recuperar-senha|redefinir-senha)\.html$/.test(page);
  if (!base && !html.includes('name="robots"')) html = html.replace("</head>", '  <meta name="robots" content="noindex, nofollow">\n  </head>');
  if (base && !privatePage) {
    const url = new URL(page === "index.html" ? "/" : page, base).href;
    urls.push(url);
    const title = html.match(/<title>(.*?)<\/title>/s)[1];
    const description = html.match(/name="description"\s+content="([^"]+)"/s)[1];
    html = html.replace("</head>", `  <link rel="canonical" href="${escape(url)}">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="pt_BR">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${escape(url)}">
    <meta property="og:image" content="${escape(new URL("src/assets/images/logo.webp", base).href)}">
    <meta property="og:image:alt" content="Open Source Burger">
    <meta name="twitter:card" content="summary">
  </head>`);
  }
  await writeFile(file, html);
}
await writeFile(resolve(destino, "robots.txt"), base ? `User-agent: *\nDisallow: /pages/administracao.html\nDisallow: /pages/finalizar-pedido.html\nDisallow: /pages/login.html\nDisallow: /pages/cadastro.html\nDisallow: /pages/confirmar-email.html\nDisallow: /pages/recuperar-senha.html\nDisallow: /pages/redefinir-senha.html\nDisallow: /pages/carrinho.html\nDisallow: /pages/minha-conta.html\nDisallow: /pages/meus-dados.html\nDisallow: /pages/enderecos.html\nDisallow: /pages/editar-endereco.html\nDisallow: /pages/meus-cupons.html\nDisallow: /pages/meus-pedidos.html\nDisallow: /api/\nSitemap: ${new URL("sitemap.xml", base).href}\n` : "User-agent: *\nDisallow: /\n");
if (base) await writeFile(resolve(destino, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.map((url) => `<url><loc>${escape(url)}</loc></url>`).join("") + "</urlset>\n");
console.log("Site gerado em dist/." + (base ? " SEO configurado." : " Demonstração sem indexação: configure PUBLIC_SITE_URL para publicar na busca."));
