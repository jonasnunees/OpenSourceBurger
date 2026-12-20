/** @file Restringe a conexão ao papel da aplicação no Neon. */
/**
 * Impede o uso da conta proprietária pela aplicação.
 * @param {string} [valor] Endereço de conexão do ambiente.
 * @returns {string} URL validada com TLS.
 * @throws {Error} Se a conexão não atender às restrições.
 */
export function obterUrlBanco(valor = process.env.DATABASE_URL) {
  try {
    const url = new URL(valor);
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      !url.hostname.endsWith(".neon.tech") ||
      decodeURIComponent(url.username) !== "osb_api" ||
      !url.password ||
      !url.pathname.slice(1) ||
      !["require", "verify-full"].includes(url.searchParams.get("sslmode"))
    ) throw new Error();
    return url.toString();
  } catch {
    // Não repassar a URL nem a mensagem original: podem conter a senha.
    throw new Error("Configure DATABASE_URL com uma conexão segura do papel osb_api.");
  }
}
