/** @module server/neon-auth
 * Integração com o SDK oficial e política de sessão.
 */
import {
  handleAuthRequest,
  parseSetCookies,
  serializeSetCookie,
  NEON_AUTH_SESSION_COOKIE_NAME,
} from "@neon/auth/server";

const prazoAuthMs = 12000;
const sessaoLocal = "osb_neon_session";
const seteDias = 7 * 24 * 60 * 60;

// Encaminha somente a credencial de sessão. Cache, JWTs e headers enviados pelo
// navegador não são usados como prova de identidade ou permissão.
/** Filtra a credencial única aceita pelo SDK.
 * @param {object} config Configuração do serviço.
 * @param {string} cookies Cabeçalho recebido.
 * @returns {string}
 */
export function cookieNeon(config, cookies) {
  const nome = config.local ? sessaoLocal : NEON_AUTH_SESSION_COOKIE_NAME;
  const entrada = cookies
    .split(";")
    .map((parte) => parte.trim())
    .filter((parte) => parte.startsWith(nome + "="));
  return entrada.length === 1 ? NEON_AUTH_SESSION_COOKIE_NAME + entrada[0].slice(nome.length) : "";
}

/** Restringe o escopo e a duração dos cookies.
 * @param {object} config Configuração do serviço.
 * @param {Headers} headers Cabeçalhos do provedor.
 * @returns {string[]}
 * @throws {Error}
 */
export function cookiesDaResposta(config, headers) {
  return headers
    .getSetCookie()
    .flatMap((linha) => parseSetCookies(linha))
    .filter((cookie) => cookie.name === NEON_AUTH_SESSION_COOKIE_NAME)
    .map((cookie) => {
      // Em HTTP local o prefixo __Secure- seria rejeitado pelo navegador.
      const maxAge = Math.min(cookie.maxAge ?? seteDias, seteDias);
      return serializeSetCookie({
        ...cookie,
        name: config.local ? sessaoLocal : cookie.name,
        domain: undefined,
        partitioned: false,
        path: "/",
        httpOnly: true,
        secure: !config.local,
        sameSite: "lax",
        maxAge,
        expires: new Date(
          Math.min(cookie.expires?.getTime() ?? Infinity, Date.now() + maxAge * 1000),
        ),
      });
    });
}

// Usa o encaminhador oficial sem o cache de sessão do SDK. O servidor do Neon
// confere a sessão vigente em toda chamada; a resposta bruta fica só no backend.
/** Executa a chamada oficial sem repetir operações incertas.
 * @param {object} config Configuração do serviço.
 * @param {string} cookies Cabeçalho recebido.
 * @param {string} caminho Operação.
 * @param {object} [dados] Corpo JSON.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function chamarNeon(config, cookies, caminho, dados) {
  const url = new URL("/api/auth/" + caminho, config.origem);
  if (caminho === "get-session") {
    url.searchParams.set("disableCookieCache", "true");
    url.searchParams.set("disableRefresh", "true");
  }
  const request = new Request(url, {
    method: dados === undefined ? "GET" : "POST",
    headers: {
      origin: config.origem,
      cookie: cookieNeon(config, cookies),
      "content-type": "application/json",
    },
    ...(dados === undefined ? {} : { body: JSON.stringify(dados) }),
  });
  let temporizador;
  try {
    // O SDK ainda não encaminha AbortSignal. Uma resposta incerta não dispara
    // repetição automática de cadastro: a pessoa pode consultar seu e-mail.
    const resposta = await Promise.race([
      handleAuthRequest(config.servico, request, caminho),
      new Promise((_, rejeitar) => {
        temporizador = setTimeout(() => rejeitar(new Error("AUTH_TIMEOUT")), prazoAuthMs);
      }),
    ]);
    const corpo = await resposta.json();
    return {
      ok: resposta.ok,
      status: resposta.status,
      corpo,
      cookies: cookiesDaResposta(config, resposta.headers),
    };
  } finally {
    clearTimeout(temporizador);
  }
}

// Também limita a sessão no servidor: encurtar só o cookie não impediria sua
// reutilização após o prazo. A data de criação é a retornada pelo próprio Neon.
/** Confere identidade e validade da sessão.
 * @param {?object} corpo Resposta do provedor.
 * @param {number} [agora] Instante em milissegundos.
 * @returns {object|null}
 * @throws {Error}
 */
export function sessaoVigente(corpo, agora = Date.now()) {
  if (corpo === null) return null;
  if (!corpo?.user || !corpo?.session) throw new Error("INVALID_SESSION_RESPONSE");
  const { user, session } = corpo;
  const criacao = Date.parse(session?.createdAt);
  const expiracao = Date.parse(session?.expiresAt);
  if (
    !user?.id ||
    !user.email ||
    session?.userId !== user.id ||
    !Number.isFinite(criacao) ||
    !Number.isFinite(expiracao) ||
    criacao > agora ||
    Math.min(expiracao, criacao + seteDias * 1000) <= agora
  )
    return null;
  return {
    id: user.id,
    email: user.email,
    confirmado: user.emailVerified === true,
    expiraEm: new Date(Math.min(expiracao, criacao + seteDias * 1000)).toISOString(),
  };
}

// Remover o cookie local somente depois de o serviço confirmar a revogação.
/** Expira a sessão no navegador.
 * @param {object} config Configuração do serviço.
 * @returns {string}
 * @throws {Error}
 */
export function limparCookieSessao(config) {
  return serializeSetCookie({
    name: config.local ? sessaoLocal : NEON_AUTH_SESSION_COOKIE_NAME,
    value: "",
    path: "/",
    httpOnly: true,
    secure: !config.local,
    sameSite: "lax",
    maxAge: 0,
    expires: new Date(0),
  });
}
