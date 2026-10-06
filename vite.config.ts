import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Esta etapa gera apenas a base React. As páginas legadas continuam no repositório.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  build: { rollupOptions: { input: 'base.html' } },
  server: {
    proxy: {
      '/api': {
        target:
          loadEnv(mode, process.cwd(), 'API_PROXY_TARGET').API_PROXY_TARGET ||
          'http://localhost:3000',
      },
    },
  },
}));
