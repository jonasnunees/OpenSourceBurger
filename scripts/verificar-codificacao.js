/** @file Valida UTF-8 e detecta sinais de texto corrompido antes de gerar o site. */
import { fileURLToPath } from "node:url";
import { readFile, readdir } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
// Resolve a raiz pelo módulo para a verificação funcionar também fora da pasta do projeto.
const raiz = fileURLToPath(new URL("../", import.meta.url));
const extensoes = new Set(['.html', '.js', '.mjs', '.css', '.json', '.sql', '.md', '.svg']);
/**
 * Examina os fontes sem percorrer dependências nem a saída gerada.
 * @returns {Promise<number>} Quantidade de arquivos conferidos.
 * @throws {Error} Se houver falha de leitura, bytes inválidos ou indícios de corrupção.
 */
export async function verificarCodificacao() {
  let total = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });

  /**
   * @param {string} caminho Arquivo relativo à raiz.
   * @returns {Promise<void>} Registra a leitura válida na contagem.
   * @throws {Error} Se o arquivo não puder ser lido ou contiver texto corrompido.
   */
  async function verificar(caminho) {
    const bytes = await readFile(resolve(raiz, caminho));
    let texto;
    try { texto = decoder.decode(bytes); }
    catch { throw new Error(`UTF-8 inválido: ${caminho}`); }
    // Escapes mantêm os próprios exemplos de corrupção fora dos arquivos.
    if (/\uFFFD|\u00C3[\u0080-\u00BF]|\u00C2[\u0080-\u00BF]|\u00E2\u20AC/.test(texto)) {
      throw new Error(`Texto com sinais de codificação corrompida: ${caminho}`);
    }
    total += 1;
  }

  /**
   * @param {string} pasta Diretório relativo à raiz.
   * @returns {Promise<void>} Conclui a leitura recursiva dos formatos de texto.
   */
  async function percorrer(pasta) {
    for (const entrada of await readdir(resolve(raiz, pasta), { withFileTypes: true })) {
      const caminho = `${pasta}/${entrada.name}`;
      if (entrada.isDirectory()) await percorrer(caminho);
      else if (extensoes.has(extname(caminho).toLowerCase())) await verificar(caminho);
    }
  }
  await verificar('index.html');
  for (const pasta of ['src', 'pages', 'api', 'server', 'scripts', 'migrations', 'docs']) await percorrer(pasta);
  return total;
}
