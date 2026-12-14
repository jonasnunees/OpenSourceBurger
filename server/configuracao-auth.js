// O cadastro só é liberado depois de configurar e validar o serviço e a migração.
export function obterConfiguracaoAuth(ambiente = process.env) {
  const origem = new URL(ambiente.AUTH_ORIGIN);
  const servico = new URL(ambiente.NEON_AUTH_BASE_URL);
  const local = ambiente.NODE_ENV !== "production" && !ambiente.VERCEL &&
    origem.protocol === "http:" && ["localhost", "127.0.0.1"].includes(origem.hostname);
  if ((!local && origem.protocol !== "https:") || origem.username || origem.password ||
      origem.pathname !== "/" || origem.search || origem.hash ||
      servico.protocol !== "https:" || !servico.hostname.endsWith(".neon.tech") ||
      servico.username || servico.password || servico.search || servico.hash ||
      !/^[a-f0-9]{64}$/i.test(ambiente.AUTH_COOKIE_SECRET || "") ||
      ambiente.AUTH_SIGNUP_ENABLED !== "true") throw new Error("AUTH_NOT_CONFIGURED");
  return { origem: origem.origin, servico: servico.href.replace(/\/$/, ""), local, segredo: ambiente.AUTH_COOKIE_SECRET };
}
