import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Esta etapa gera apenas a base React. As páginas legadas continuam no repositório.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { rollupOptions: { input: 'base.html' } },
});
