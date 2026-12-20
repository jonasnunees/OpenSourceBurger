/** Coordena a sessão visual sem persistir credenciais ou dados do perfil. */
import { guardarCupomPedido } from "./cupom-pedido.js";
import { destinoSeguro } from "./regras-sessao.js";

// Só mantemos o estado visual em memória. Nenhum cookie, token ou perfil é
// armazenado pelo JavaScript. Toda autorização depende da API e do Neon.
const ouvintes = new Set();
let estado = { tipo: "verificando" };
let geracao = 0;
let consulta;
let temporizador;
let saindo = false;
let canal;
try { canal = new BroadcastChannel("osb-sessao"); } catch { /* Revalidação por foco continua disponível. */ }

/**
 * Envia dados apenas à API local.
 * @param {string} acao Rota da aplicação.
 * @param {Object} [dados] Corpo da operação.
 * @returns {Promise<Object>} Resposta pública da API.
 */
export async function solicitarAuth(acao, dados) {
  let resposta, resultado;
  try {
    resposta = await fetch(`/api/auth/${acao}`, {
      method: dados === undefined ? "GET" : "POST", credentials: "same-origin",
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000),
      headers: dados === undefined ? {} : { "Content-Type": "application/json", "X-OSB-Request": "1" },
      ...(dados === undefined ? {} : { body: JSON.stringify(dados) }),
    });
    resultado = await resposta.json();
    if (!resultado || typeof resultado !== "object" || Array.isArray(resultado)) throw new Error();
  } catch {
    // Não encaminhar exceções do navegador, que podem incluir a URL da operação.
    throw new Error("Não foi possível conferir o resultado. Verifique sua conexão e tente novamente.");
  }
  if (!resposta.ok) {
    const validacao = resposta.status >= 400 && resposta.status < 500;
    const mensagem = validacao && typeof resultado.mensagem === "string" && resultado.mensagem.trim()
      ? resultado.mensagem : "Não foi possível concluir a solicitação. Tente novamente mais tarde.";
    throw Object.assign(new Error(mensagem), {
      status: resposta.status,
      campos: validacao ? resultado.campos : undefined,
      confirmacaoPendente: validacao && resultado.confirmacaoPendente === true,
    });
  }
  return resultado;
}

/**
 * @param {Object} novo Estado visual compartilhado.
 * @returns {void}
 */
function publicar(novo) {
  // Ausência confirmada da conta encerra o benefício, sem apagar carrinho ou tentativa.
  if (["visitante", "pendente"].includes(novo.tipo)) guardarCupomPedido("");
  estado = novo;
  for (const ouvir of ouvintes) ouvir(estado);
}

/**
 * @param {Function} ouvir Recebe cada estado.
 * @returns {Function} Cancela a observação.
 */
export function observarSessao(ouvir) {
  ouvintes.add(ouvir);
  ouvir(estado);
  return () => ouvintes.delete(ouvir);
}

// Compartilha apenas uma consulta em andamento, nunca uma autorização em cache.
/**
 * @returns {Promise<void>} Conclui a consulta da sessão atual.
 */
export function verificarSessao() {
  if (saindo) return Promise.resolve();
  if (consulta) return consulta;
  const atual = ++geracao;
  clearTimeout(temporizador);
  publicar({ tipo: "verificando" });
  consulta = (async () => {
    try {
      const resultado = await solicitarAuth("sessao");
      if (atual !== geracao) return;
      const restante = Date.parse(resultado.expiraEm) - Date.now();
      if (typeof resultado.expiraEm !== "string" || resultado.autenticado !== true || !Number.isFinite(restante) || restante <= 0) throw new Error("Não foi possível validar sua sessão. Tente novamente.");
      publicar({ tipo: "autenticado", expiraEm: resultado.expiraEm });
      // Detecta expiração e revogação externa enquanto a página permanece aberta.
      temporizador = setTimeout(() => void verificarSessao(), Math.min(restante, 60000));
    } catch (erro) {
      if (atual !== geracao) return;
      publicar({ tipo: erro.status === 401 ? "visitante" : erro.confirmacaoPendente ? "pendente" : "erro", mensagem: erro.message });
    } finally {
      if (atual === geracao) consulta = undefined;
    }
  })();
  return consulta;
}

/**
 * Invalida respostas pendentes.
 * @returns {void}
 */
function ocultarSessao() {
  geracao++;
  consulta = undefined;
  clearTimeout(temporizador);
  publicar({ tipo: "verificando" });
}

// Falha de revogação mantém a interface bloqueada e permite repetir. Não há
// limpeza de carrinho, anúncio de sucesso ou redirecionamento antes da resposta.
/**
 * @returns {Promise<boolean>} Indica se a saída foi confirmada.
 */
export async function encerrarSessao() {
  if (saindo) return false;
  saindo = true;
  ocultarSessao();
  try {
    const resultado = await solicitarAuth("sair", {});
    if (resultado.etapa !== "saiu") throw new Error("O serviço não confirmou a saída. Tente novamente.");
    publicar({ tipo: "visitante" });
    canal?.postMessage("revalidar");
    return true;
  } catch (erro) {
    publicar({ tipo: "erro", mensagem: erro.message });
    throw erro;
  } finally { saindo = false; }
}

/**
 * @param {string} [destino] Página interna pretendida.
 * @returns {string} Caminho de login com retorno permitido.
 */
export function urlLogin(destino = location.pathname + location.hash) {
  return `/pages/login.html?destino=${encodeURIComponent(destinoSeguro(destino))}`;
}

// Chamado somente depois da confirmação real da exclusão pelo servidor.
/**
 * Descarta a sessão após a exclusão.
 * @returns {void}
 */
export function confirmarExclusaoLocal() {
  ocultarSessao();
  publicar({ tipo: 'visitante' });
  canal?.postMessage('revalidar');
}

window.addEventListener("pageshow", () => void verificarSessao());
window.addEventListener("pagehide", ocultarSessao);
window.addEventListener("focus", () => { if (!document.hidden) void verificarSessao(); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) ocultarSessao();
  else void verificarSessao();
});
if (canal) canal.onmessage = () => { ocultarSessao(); if (!document.hidden) void verificarSessao(); };
