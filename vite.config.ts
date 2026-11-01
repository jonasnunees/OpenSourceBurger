/**
 * Configura o Vite, ferramenta que prepara e serve os arquivos da aplicação.
 * Inclui React, estilos, compatibilidade com endereços antigos e acesso à API local.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { handleApiRequest } from './server/local-api.ts';
import { LEGACY_ROUTES } from './src/app/routes.ts';

function compatibilityHtml(route: string) {
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Abrindo Open Source Burger</title><script>
const params = new URLSearchParams(location.search);
const fragment = location.hash.slice(1);
if (fragment && !fragment.startsWith('/')) {
  for (const [key, value] of new URLSearchParams(fragment)) params.set(key, value);
}
location.replace('/base.html#' + ${JSON.stringify(route)} + (params.size ? '?' + params.toString() : ''));
</script><p>Abrindo a aplicação…</p></html>`;
}

const compatibilityEntries = Object.entries(LEGACY_ROUTES)
  .filter(([name]) => !['carrinho', 'modalidade'].includes(name))
  .map(([name, route]) => ({
    fileName: name === 'index' ? 'index.html' : `src/pages/${name}.html`,
    route,
  }));

// As páginas de compatibilidade substituem o endereço antigo no histórico e preservam seus parâmetros.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'legacy-route-compatibility',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const requestedPath = request.url?.split('?')[0];
          const pathname = requestedPath === '/' ? '/index.html' : requestedPath;
          const entry = compatibilityEntries.find((item) => '/' + item.fileName === pathname);
          if (!entry) return next();
          response.setHeader('Content-Type', 'text/html; charset=utf-8');
          response.end(compatibilityHtml(entry.route));
        });
      },
      generateBundle() {
        for (const entry of compatibilityEntries)
          this.emitFile({
            type: 'asset',
            fileName: entry.fileName,
            source: compatibilityHtml(entry.route),
          });
      },
    },
    {
      name: 'local-api',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          if (!request.url?.split('?')[0].startsWith('/api/')) return next();
          void handleApiRequest(request, response);
        });
      },
    },
  ],
  build: { rollupOptions: { input: 'base.html' } },
});
