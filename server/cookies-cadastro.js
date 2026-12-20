/** @file Mantém o rascunho de cadastro por até um dia sem conceder acesso à conta. */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { parseCookieValue, serializeSetCookie } from "@neon/auth/server";

const prazo = 24 * 60 * 60;
/**
 * Reserva o prefixo __Host- para ambientes com HTTPS.
 * @param {Object} config Configuração validada do serviço.
 * @returns {string} Nome usado na escrita e na leitura.
 */
const nomeCookie = (config) => config.local ? "osb_cadastro" : "__Host-osb_cadastro";

// Guarda apenas dados e aceite temporários, cifrados e autenticados pelo servidor.
// Este cookie nunca concede acesso pessoal e não contém senha nem código de e-mail.
/**
 * Vincula o conteúdo protegido ao nome do cookie.
 * @param {Object} config Configuração validada do serviço.
 * @param {Object} dados Rascunho com aceite e identificador temporário.
 * @param {number} [agora] Instante de referência em milissegundos.
 * @returns {string} Cabeçalho Set-Cookie.
 * @throws {Error} Se não for possível serializar ou proteger os dados.
 */
export function gravarRascunho(config, dados, agora = Date.now()) {
  const iv = randomBytes(12);
  const cifra = createCipheriv("aes-256-gcm", Buffer.from(config.segredo, "hex"), iv);
  cifra.setAAD(Buffer.from(nomeCookie(config)));
  const conteudo = Buffer.concat([cifra.update(JSON.stringify({ ...dados, exp: agora + prazo * 1000 })), cifra.final()]);
  const valor = Buffer.concat([iv, cifra.getAuthTag(), conteudo]).toString("base64url");
  return serializeSetCookie({ name: nomeCookie(config), value: valor, path: "/", httpOnly: true, secure: !config.local, sameSite: "lax", maxAge: prazo });
}

/**
 * Descarta dados inválidos ou fora da janela de validade.
 * @param {Object} config Configuração validada do serviço.
 * @param {string} cookies Cabeçalho Cookie recebido.
 * @param {number} [agora] Instante de referência em milissegundos.
 * @returns {Object|null} Rascunho autenticado ou ausência de dados válidos.
 */
export function lerRascunho(config, cookies, agora = Date.now()) {
  try {
    const valor = parseCookieValue(cookies, nomeCookie(config));
    if (!valor || valor.length > 3500) return null;
    const bytes = Buffer.from(valor, "base64url");
    const cifra = createDecipheriv("aes-256-gcm", Buffer.from(config.segredo, "hex"), bytes.subarray(0, 12));
    cifra.setAAD(Buffer.from(nomeCookie(config)));
    cifra.setAuthTag(bytes.subarray(12, 28));
    const dados = JSON.parse(Buffer.concat([cifra.update(bytes.subarray(28)), cifra.final()]).toString());
    if (!dados.nonce || !Number.isFinite(dados.exp) || dados.exp <= agora || dados.exp > agora + prazo * 1000) return null;
    return dados;
  } catch {
    return null;
  }
}

/**
 * Expira o cookie no mesmo caminho em que foi criado.
 * @param {Object} config Configuração validada do serviço.
 * @returns {string} Cabeçalho Set-Cookie para remoção.
 */
export function limparRascunho(config) {
  return serializeSetCookie({ name: nomeCookie(config), value: "", path: "/", httpOnly: true, secure: !config.local, sameSite: "lax", maxAge: 0 });
}
