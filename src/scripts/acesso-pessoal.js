/** @file Proteção das páginas pessoais e carregamento do perfil da sessão atual. */
import {
  observarSessao,
  verificarSessao,
  solicitarAuth,
  encerrarSessao,
  urlLogin,
} from "./sessao.js";

/**
 * Confere a identidade antes de reapresentar rascunhos. A autorização permanece no servidor.
 * @param {AbortSignal} [sinal] Cancelamento da consulta.
 * @returns {Promise<Object>} Perfil com e-mail confirmado.
 * @throws {Error} Se a API não confirmar o perfil da conta.
 */
export async function consultarPerfil(sinal) {
  const dados = await solicitarAuth("conta", undefined, sinal);
  if (typeof dados.email !== "string" || !dados.email.trim())
    throw new Error("Não foi possível confirmar a conta.");
  return dados;
}

/**
 * Limita a uma revalidação automática por sequência de recusas.
 * @returns {{tratar: (erro: Object) => boolean, reiniciar: () => void}} Controle por página.
 */
export function controleDeRecusa() {
  let recusado = false;
  return {
    /** @param {Object} erro Resposta da API.
     * @returns {boolean} Indica se solicitou nova verificação. */
    tratar(erro) {
      if (recusado || ![401, 403].includes(erro.status)) return false;
      recusado = true;
      void verificarSessao();
      return true;
    },
    /** @returns {void} Permite nova tentativa após sucesso ou ação explícita. */
    reiniciar() {
      recusado = false;
    },
  };
}

const protegidos = new WeakSet();
// A estrutura pública aparece imediatamente; o conteúdo pessoal só é revelado
// depois da sessão, e cada resposta tardia perde validade ao mudar de estado.
/** @param {{perfil?:boolean,preservarFormulario?:boolean}} [opcoes] Requisitos da página.
 * @returns {void}
 */
export function protegerPaginaPessoal({
  perfil = false,
  preservarFormulario = false,
} = {}) {
  const painel = document.querySelector("[data-sessao-estado]");
  const conteudo = document.querySelector("[data-sessao-conteudo]");
  if (!painel || protegidos.has(painel)) return;
  const mensagem = painel.querySelector("[data-sessao-mensagem]");
  const tentar = painel.querySelector("[data-sessao-tentar]");
  const entrar = painel.querySelector("[data-sessao-login]");
  const confirmar = painel.querySelector("[data-sessao-confirmar]");
  const sairPendente = painel.querySelector("[data-sessao-sair]");
  const sairConta = document.querySelector("[data-conta-sair]");
  if (
    !conteudo ||
    !mensagem ||
    !tentar ||
    !entrar ||
    !confirmar ||
    !sairPendente
  )
    return;
  protegidos.add(painel);
  let leitura;
  const recusa = controleDeRecusa();
  let versao = 0;
  let saindo = false;
  entrar.href = urlLogin();
  confirmar.href = `confirmar-email.html?destino=${encodeURIComponent(location.pathname)}`;

  /** @returns {void} */
  function limparDados() {
    conteudo.hidden = true;
    conteudo
      .querySelectorAll(
        "[data-conta-nome], [data-conta-email], [data-conta-telefone]",
      )
      .forEach((campo) => {
        campo.textContent = "";
      });
    if (!preservarFormulario)
      conteudo
        .querySelectorAll("form")
        .forEach((formulario) => formulario.reset());
  }

  /** @param {Object} estado Estado visual recebido da sessão.
   * @returns {void}
   */
  function atualizarPainel(estado) {
    painel.hidden = false;
    painel.setAttribute(
      "aria-busy",
      String(
        estado.tipo === "verificando" ||
          (perfil && estado.tipo === "autenticado"),
      ),
    );
    tentar.hidden = estado.tipo !== "erro";
    tentar.disabled = estado.tipo === "verificando" || saindo;
    entrar.hidden = !["visitante", "erro"].includes(estado.tipo);
    confirmar.hidden = estado.tipo !== "pendente";
    confirmar.textContent = "Confirmar meu e-mail";
    sairPendente.hidden = !["pendente", "erro"].includes(estado.tipo);
    sairPendente.disabled = saindo;
    if (sairConta) sairConta.disabled = saindo || estado.tipo !== "autenticado";
    mensagem.textContent = saindo
      ? "Encerrando sua sessão…"
      : {
          verificando: "Verificando sua sessão…",
          visitante:
            "Entre na sua conta para continuar. Se sua sessão terminou, entre novamente.",
          pendente: "Confirme seu e-mail para acessar suas páginas pessoais.",
          erro: estado.mensagem,
          autenticado: "Carregando sua conta…",
        }[estado.tipo];
  }
  /** @param {Object} estado Sessão que autoriza a leitura.
   * @returns {Promise<void>} Atualização do conteúdo protegido.
   */
  async function atualizarAcesso(estado) {
    const atual = ++versao;
    // O cancelamento poupa a leitura. A versão protege também respostas já recebidas.
    leitura?.abort();
    leitura = undefined;
    limparDados();
    atualizarPainel(estado);
    if (estado.tipo !== "autenticado") return;
    try {
      if (perfil) {
        leitura = new AbortController();
        const dados = await consultarPerfil(leitura.signal);
        if (atual !== versao) return;
        recusa.reiniciar();
        document.querySelector("[data-conta-nome]").textContent =
          dados.nome || "Nome não informado";
        document.querySelector("[data-conta-email]").textContent = dados.email;
        document.querySelector("[data-conta-telefone]").textContent =
          dados.telefone || "Não informado";
      }
      if (atual !== versao) return;
      painel.setAttribute("aria-busy", "false");
      painel.hidden = true;
      conteudo.hidden = false;
    } catch (erro) {
      if (atual !== versao) return;
      // Se a sessão continuar válida e o perfil for recusado de novo, aguarde uma ação do usuário.
      if (recusa.tratar(erro)) return;
      painel.setAttribute("aria-busy", "false");
      mensagem.textContent = erro.message;
      tentar.hidden = false;
      tentar.disabled = false;
      entrar.hidden = false;
      confirmar.hidden = erro.status !== 404;
      if (erro.status === 404) confirmar.textContent = "Retomar cadastro";
      sairPendente.hidden = false;
    }
  }
  observarSessao(atualizarAcesso);

  tentar.addEventListener("click", () => {
    recusa.reiniciar();
    void verificarSessao();
  });
  /** @returns {Promise<void>} Saída com nova tentativa em caso de falha. */
  async function sair() {
    if (saindo) return;
    saindo = true;
    if (sairConta) sairConta.disabled = true;
    sairPendente.disabled = true;
    try {
      if (await encerrarSessao()) location.replace(urlLogin());
    } catch (erro) {
      mensagem.textContent =
        erro.message + " A saída não foi confirmada. Tente novamente.";
      mensagem.focus();
    } finally {
      saindo = false;
      sairPendente.disabled = false;
      tentar.disabled = false;
    }
  }
  sairConta?.addEventListener("click", () => void sair());
  sairPendente.addEventListener("click", () => void sair());
}
