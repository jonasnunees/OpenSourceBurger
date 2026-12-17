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

export async function solicitarAuth(acao, dados) {
  let resposta;
  try {
    resposta = await fetch(`/api/auth/${acao}`, {
      method: dados === undefined ? "GET" : "POST", credentials: "same-origin",
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000),
      headers: dados === undefined ? {} : { "Content-Type": "application/json", "X-OSB-Request": "1" },
      ...(dados === undefined ? {} : { body: JSON.stringify(dados) }),
    });
    const resultado = await resposta.json();
    if (!resposta.ok) throw Object.assign(new Error(resultado.mensagem || "Não foi possível concluir a solicitação."), { status: resposta.status, campos: resultado.campos, confirmacaoPendente: resultado.confirmacaoPendente === true });
    return resultado;
  } catch (erro) {
    if (erro.status) throw erro;
    throw new Error("Não foi possível conferir o resultado. Verifique sua conexão e tente novamente.");
  }
}

function publicar(novo) {
  estado = novo;
  for (const ouvir of ouvintes) ouvir(estado);
}

export function observarSessao(ouvir) {
  ouvintes.add(ouvir);
  ouvir(estado);
  return () => ouvintes.delete(ouvir);
}

// Compartilha apenas uma consulta em andamento, nunca uma autorização em cache.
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
      if (resultado.autenticado !== true || !Number.isFinite(restante) || restante <= 0) throw new Error("Não foi possível validar sua sessão. Tente novamente.");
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

function ocultarSessao() {
  geracao++;
  consulta = undefined;
  clearTimeout(temporizador);
  publicar({ tipo: "verificando" });
}

// Falha de revogação mantém a interface bloqueada e permite repetir. Não há
// limpeza de carrinho, anúncio de sucesso ou redirecionamento antes da resposta.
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

export function urlLogin(destino = location.pathname + location.hash) {
  return `/pages/login.html?destino=${encodeURIComponent(destinoSeguro(destino))}`;
}

// Chamado somente depois da confirmação real da exclusão pelo servidor.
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
