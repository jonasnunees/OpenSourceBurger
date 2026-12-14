import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { parseCookieValue, serializeSetCookie } from "@neon/auth/server";

const prazo = 24 * 60 * 60;
const nomeCookie = (config) => config.local ? "osb_cadastro" : "__Host-osb_cadastro";

// Guarda apenas dados e aceite temporários, cifrados e autenticados pelo servidor.
// Este cookie nunca concede acesso pessoal e não contém senha nem código de e-mail.
export function gravarRascunho(config, dados, agora = Date.now()) {
  const iv = randomBytes(12);
  const cifra = createCipheriv("aes-256-gcm", Buffer.from(config.segredo, "hex"), iv);
  cifra.setAAD(Buffer.from(nomeCookie(config)));
  const conteudo = Buffer.concat([cifra.update(JSON.stringify({ ...dados, exp: agora + prazo * 1000 })), cifra.final()]);
  const valor = Buffer.concat([iv, cifra.getAuthTag(), conteudo]).toString("base64url");
  return serializeSetCookie({ name: nomeCookie(config), value: valor, path: "/", httpOnly: true, secure: !config.local, sameSite: "lax", maxAge: prazo });
}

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

export function limparRascunho(config) {
  return serializeSetCookie({ name: nomeCookie(config), value: "", path: "/", httpOnly: true, secure: !config.local, sameSite: "lax", maxAge: 0 });
}
