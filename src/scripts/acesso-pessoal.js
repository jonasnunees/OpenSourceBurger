/** @file Proteção das páginas pessoais e carregamento do perfil da sessão atual. */
import {
  observarSessao,
  verificarSessao,
  solicitarAuth,
  encerrarSessao,
  urlLogin,
} from "./sessao.js";

const protegidos = new WeakSet();
// A estrutura pública aparece imediatamente; o conteúdo pessoal só é revelado
// depois da sessão, e cada resposta tardia perde validade ao mudar de estado.
/** @param {{perfil?:boolean,preservarFormulario?:boolean}} [opcoes] Requisitos da página.
 * @returns {void}
 */
export function protegerPaginaPessoal({ perfil = false, preservarFormulario = false } = {}) {
  const painel = document.querySelector("[data-sessao-estado]");
  const conteudo = document.querySelector("[data-sessao-conteudo]");
  if (!painel || protegidos.has(painel)) return;
  const mensagem = painel.querySelector("[data-sessao-mensagem]");
  const tentar = painel.querySelector("[data-sessao-tentar]");
  const entrar = painel.querySelector("[data-sessao-login]");
  const confirmar = painel.querySelector("[data-sessao-confirmar]");
  const sairPendente = painel.querySelector("[data-sessao-sair]");
  const sairConta = document.querySelector("[data-conta-sair]");
  if (!conteudo || !mensagem || !tentar || !entrar || !confirmar || !sairPendente) return;
  protegidos.add(painel);
  let leitura;
  let perfilRecusado = false;
  let versao = 0;
  let saindo = false;
  entrar.href = urlLogin();
  confirmar.href = `confirmar-email.html?destino=${encodeURIComponent(location.pathname)}`;

  /** @returns {void} */
  function limparDados() {
    conteudo.hidden = true;
    conteudo
      .querySelectorAll("[data-conta-nome], [data-conta-email], [data-conta-telefone]")
      .forEach((campo) => {
        campo.textContent = "";
      });
    if (!preservarFormulario)
      conteudo.querySelectorAll("form").forEach((formulario) => formulario.reset());
  }

  /** @param {Object} estado Estado visual recebido da sessão.
   * @returns {void}
   */
  function atualizarPainel(estado) {
    painel.hidden = false;
    painel.setAttribute("aria-busy", String(estado.tipo === "verificando"));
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
          visitante: "Entre na sua conta para continuar. Se sua sessão terminou, entre novamente.",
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
        const dados = await solicitarAuth("conta", undefined, leitura.signal);
        if (atual !== versao) return;
        perfilRecusado = false;
        document.querySelector("[data-conta-nome]").textContent =
          dados.nome || "Nome não informado";
        document.querySelector("[data-conta-email]").textContent = dados.email;
        document.querySelector("[data-conta-telefone]").textContent =
          dados.telefone || "Não informado";
      }
      if (atual !== versao) return;
      painel.hidden = true;
      conteudo.hidden = false;
    } catch (erro) {
      if (atual !== versao) return;
      // Se a sessão continuar válida e o perfil for recusado de novo, aguarde uma ação do usuário.
      if (!perfilRecusado && [401, 403].includes(erro.status)) {
        perfilRecusado = true;
        void verificarSessao();
        return;
      }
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
    perfilRecusado = false;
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
      mensagem.textContent = erro.message + " A saída não foi confirmada. Tente novamente.";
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
