// Impede publicar arquivos com bytes inválidos ou sinais de texto corrompido.
import { readFile, readdir } from 'node:fs/promises';
import { extname } from 'node:path';
const extensoes = new Set(['.html', '.js', '.mjs', '.css', '.json', '.sql', '.md', '.svg']);
export async function verificarCodificacao() {
  let total = 0;
  async function verificar(caminho) {
    const bytes = await readFile(caminho);
    let texto;
    try { texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { throw new Error(`UTF-8 inválido: ${caminho}`); }
    // Escapes mantêm os próprios exemplos de corrupção fora dos arquivos.
    if (/\uFFFD|\u00C3[\u0080-\u00BF]|\u00C2[\u0080-\u00BF]|\u00E2\u20AC/.test(texto)) {
      throw new Error(`Texto com sinais de codificação corrompida: ${caminho}`);
    }
    total += 1;
  }
  async function percorrer(pasta) {
    for (const entrada of await readdir(pasta, { withFileTypes: true })) {
      const caminho = `${pasta}/${entrada.name}`;
      if (entrada.isDirectory()) await percorrer(caminho);
      else if (extensoes.has(extname(caminho))) await verificar(caminho);
    }
  }
  await verificar('index.html');
  for (const pasta of ['src', 'pages', 'api', 'server', 'scripts', 'migrations', 'docs']) await percorrer(pasta);
  return total;
}
