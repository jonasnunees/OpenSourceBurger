/**
 * Verificações da aplicação no navegador por meio do Playwright.
 * O programa reproduz ações do usuário e confere os resultados; falhas interrompem a execução.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'vite';

// Os testes de navegador usam apenas dados fictícios e não carregam o arquivo .env.local.
const server = await createServer({
  server: { host: '127.0.0.1', port: 4174, strictPort: true },
});
try {
  await server.listen();
  for (const script of [
    'auth-browser-test.mjs',
    'account-browser-test.mjs',
    'location-browser-test.mjs',
    'legal-browser-test.mjs',
    'app-browser-test.mjs',
  ]) {
    console.log(`Validando ${script}`);
    await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [`scripts/${script}`], {
        stdio: 'inherit',
        env: {
          ...process.env,
          MIGRATION_TEST_URL: 'http://127.0.0.1:4174/base.html',
          MIGRATION_TEST_OUTPUT: 'tmp/audit/migration',
        },
        timeout: 600000,
      });
      child.on('error', reject);
      child.on('exit', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`${script}: código ${code}`));
      });
    });
  }
} finally {
  await server.close();
}
