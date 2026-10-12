import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { handleApiRequest } from './server/local-api.ts';

// Esta etapa gera apenas a base React. As páginas legadas continuam no repositório.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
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
