/** @file Coordena as abas, as consultas e as ações do painel administrativo. */
import { configurarAbas } from "./abas-administrativas.js";
import "../components/campo-senha.js";
import { carregarCampanhas, limparCampanhas, iniciarSuspensaoCupons } from "./campanhas.js";
import {
  iniciarAtendimento,
  preencherAtendimento,
  limparAtendimento,
} from "./atendimento-administrativo.js";
import { iniciarEntrega, preencherEntrega, limparEntrega } from "./entrega-administrativa.js";
import { iniciarOpcoes, preencherOpcoes, limparOpcoes } from "./opcoes-administrativas.js";
import {
  iniciarCadastroProdutos,
  preencherCadastroProdutos,
  limparCadastroProdutos,
  produtoArquivado,
} from "./cadastro-produtos-administrativo.js";
import {
  iniciarPromocoes,
  preencherPromocoes,
  limparPromocoes,
} from "./promocoes-administrativas.js";
import { iniciarPremios, preencherPremios, limparPremios } from "./premios-administrativos.js";
import { carregarProdutos } from "./catalogo-remoto.js";
import { solicitarAuth, encerrarSessao } from "./sessao.js";

import { $, texto } from "./interface-administrativa.js";

import { MAX_PAGINA } from "./regras-administracao.js";
import { proximoLote } from "./paginacao.js";
import { preencherPedidos, preencherResumo, preencherDetalhes } from "./pedidos-administrativos.js";
import { iniciarEquipe, preencherEquipe, preencherAuditoria } from "./equipe-administrativa.js";
import {
  iniciarDisponibilidade,
  preencherProdutos,
  renderizarProdutos,
  limparProdutos,
} from "./disponibilidade-administrativa.js";
const TAMANHO_PAGINA = 50;
const INTERVALO_ACESSO = 60_000;
let conta;
/**
 * Define a data inicial dos filtros.
 * @returns {string} Dia da loja.
 */
const hoje = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const conteudo = $("[data-admin-conteudo]"),
  acesso = $("[data-admin-acesso]");
const detalhes = $("[data-admin-detalhes]"),
  confirmacao = $("[data-admin-confirmacao]");
let verificacao;
let geracao = 0,
  pagina = 0,
  paginaAuditoria = 0,
  papel,
  ocupado = false,
  pendente;
let inicializado = false;
let maisPedidos = false,
  maisAuditoria = false;

// Dados pessoais ficam somente na memória e são removidos ao ocultar ou sair da página.
/** Invalida consultas e remove dados pessoais ao abandonar a visita.
 * @returns {void}
 */
function limpar() {
  limparCampanhas();
  limparAtendimento();
  limparEntrega();
  limparOpcoes();
  limparCadastroProdutos();
  limparPromocoes();
  limparPremios();
  geracao++;
  verificacao = null;
  papel = null;
  inicializado = false;
  ocupado = false;
  conteudo.hidden = true;
  detalhes.close();
  confirmacao.close();
  pendente = null;

  conta = null;
  limparProdutos();
  preencherEquipe([]);
  pagina = paginaAuditoria = 0;
  maisPedidos = maisAuditoria = false;
  texto("[data-admin-pagina]", "");
  texto("[data-auditoria-pagina]", "");
  for (const s of [
    "[data-admin-pedidos]",
    "[data-admin-produtos]",
    "[data-admin-auditoria]",
    "[data-admin-resumo]",
    "[data-detalhes-itens]",
    "[data-detalhes-historico]",
    "[data-detalhes-acoes]",
  ])
    $(s).replaceChildren();
  for (const elemento of document.querySelectorAll(
    "[data-admin-identidade], [data-admin-permissao], [data-detalhes-numero], [data-detalhes-nome], [data-detalhes-whatsapp], [data-detalhes-endereco], [data-detalhes-observacao], [data-confirmacao-resumo]",
  ))
    elemento.textContent = "";
  $("[data-admin-confirmar-formulario]").reset();
  $("[data-admin-equipe-formulario]").reset();
  $("[data-admin-login]").reset();
  $("#senha-equipe").type = "password";
  for (const campo of [
    "cupom",
    "situacao",
    "data",
    "modalidade",
    "subtotal",
    "taxa",
    "total",
    "pagamento",
    "troco",
  ])
    texto(`[data-detalhes-${campo}]`, "");
}
/**
 * Limpa dados restritos e decide quais opções de recuperação mostrar.
 * @param {Error} e Falha recebida.
 * @param {Object} [opcoes] Preferências de aviso e nova tentativa.
 * @returns {void}
 */
function erro(e, { silencioso = false, tentar = false } = {}) {
  limpar();
  acesso.hidden = false;
  bloquear(false);
  $("[data-admin-erro]").hidden = silencioso;
  texto("[data-admin-erro]", silencioso ? "" : e.message);
  $("[data-admin-tentar]").hidden = !tentar;
}
/**
 * Evita ações concorrentes e restaura os limites da paginação.
 * @param {boolean} valor Indica operação em curso.
 * @returns {void}
 */
function bloquear(valor) {
  ocupado = valor;
  for (const campo of document.querySelectorAll(
    'fieldset, button:not([role="tab"]), [data-admin-busca-produtos], #situacao-produtos, [data-produto-precos] input, [data-opcoes-produto], [data-opcoes-grupo]',
  ))
    campo.disabled = valor;
  conteudo.setAttribute("aria-busy", String(valor));
  if (!valor) {
    for (const botao of document.querySelectorAll("[data-produto-alterar]"))
      botao.disabled = produtoArquivado(botao.dataset.produtoId);
    $("[data-admin-anterior]").disabled = pagina === 0;
    $("[data-admin-proxima]").disabled = !maisPedidos;
    $("[data-auditoria-anterior]").disabled = paginaAuditoria === 0;
    $("[data-auditoria-proxima]").disabled = !maisAuditoria;
  }
}
/**
 * Extrai o resultado da ação administrativa.
 * @param {string} acao Operação solicitada.
 * @param {Object} [dados] Parâmetros da operação.
 * @returns {Promise<*>} Resultado do servidor.
 */
async function api(acao, dados = {}) {
  const { resultado } = await solicitarAuth("administracao", {
    acao,
    ...dados,
  });
  return resultado;
}
/**
 * Lê o intervalo do filtro de pedidos.
 * @returns {Object} Datas de início e fim.
 */
function periodo() {
  return { inicio: $("#pedidos-inicio").value, fim: $("#pedidos-fim").value };
}

/**
 * O servidor devolve até 51 registros. O último só indica se há outra página.
 * @param {Object[]} registros Resultado da API.
 * @param {number} indice Página solicitada.
 * @returns {{lote:Object[],mais:boolean}} Dados exibíveis e limite de avanço.
 */
function paginar(registros, indice) {
  const { lote, terminou } = proximoLote(registros, 0, TAMANHO_PAGINA);
  return { lote, mais: !terminou && indice < MAX_PAGINA };
}
/**
 * Captura as mesmas datas para pedidos e indicadores. Funcionários só consultam pedidos.
 * @param {number} versao Visita autorizada.
 * @returns {Promise<void>}
 */
async function carregarPedidos(versao) {
  const datas = periodo();
  const [pedidos, resumo] = await Promise.all([
    api("pedidos", {
      ...datas,
      situacao: $("#pedidos-situacao").value,
      pagina,
    }),
    papel === "admin" ? api("resumo", datas) : null,
  ]);
  if (versao !== geracao) return;
  const { lote, mais } = paginar(pedidos, pagina);
  maisPedidos = mais;
  preencherPedidos(lote, pagina, abrirPedido);
  if (resumo) preencherResumo(resumo);
}
/**
 * Só avança o índice quando a consulta da página termina na mesma visita.
 * @param {number} versao Geração ativa.
 * @param {number} [indice] Página desejada.
 * @returns {Promise<void>}
 */
async function carregarAuditoria(versao, indice = paginaAuditoria) {
  const eventos = await api("auditoria", { pagina: indice });
  if (versao !== geracao) return;
  const { lote, mais } = paginar(eventos, indice);
  paginaAuditoria = indice;
  maisAuditoria = mais;
  preencherAuditoria(lote, indice);
}
/**
 * Reúne definições e preços atuais antes de calcular a prévia do prêmio.
 * @param {number} versao Geração ativa.
 * @returns {Promise<void>}
 */
async function consultarPremios(versao) {
  const [premios, catalogo] = await Promise.all([api("premios"), carregarProdutos()]);
  if (versao === geracao) preencherPremios(premios, catalogo);
}
/**
 * Compartilha a leitura entre a carga inicial e os botões de atualização.
 * @param {string} acao Consulta administrativa.
 * @param {Function} preencher Aplica os dados à aba.
 * @returns {Function} Leitura protegida pela geração da visita.
 */
function consulta(acao, preencher) {
  return async (versao) => {
    const dados = await api(acao);
    if (versao === geracao) preencher(dados);
  };
}
const consultas = {
  premio: consultarPremios,
  promocao: consulta("promocoes", preencherPromocoes),
  "cadastro-produto": consulta("cadastro_produtos", preencherCadastroProdutos),
  opcoes: consulta("opcoes", preencherOpcoes),
  entrega: consulta("areas_entrega", preencherEntrega),
  atendimento: consulta("atendimento", preencherAtendimento),
  "admin-produtos": consulta("produtos", preencherProdutos),
};
const consultarEquipe = consulta("equipe", preencherEquipe);
/**
 * Limita cada grupo a três requisições. O cadastro determina quais produtos
 * estão arquivados e precisa estar pronto antes da lista de disponibilidade.
 * @param {number} versao Geração autorizada como administrador.
 * @returns {Promise<boolean|undefined>} Se a lista de campanhas também foi atualizada.
 */
async function carregarAdministracao(versao) {
  const grupos = [
    [consultas["cadastro-produto"], consultas.opcoes, consultas.promocao],
    [consultas["admin-produtos"], consultas.entrega, consultas.atendimento],
    [consultas.premio, consultarEquipe],
  ];
  for (const grupo of grupos) {
    if (versao !== geracao) return;
    await Promise.all(grupo.map((consultar) => consultar(versao)));
  }
  if (versao !== geracao) return;
  const [, campanhasAtualizadas] = await Promise.all([
    carregarAuditoria(versao),
    carregarCampanhas(),
  ]);
  return campanhasAtualizadas;
}
/**
 * Inicia uma nova geração para descartar respostas da carga anterior.
 * @param {Object} [opcoes] Contexto da verificação.
 * @param {Object} [opcoes.sessaoVerificada] Resultado recém-validado após troca de conta.
 * @param {boolean} [opcoes.aposLogin] Permite informar uma recusa após login explícito.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function carregar({ aposLogin = false, sessaoVerificada } = {}) {
  if (ocupado || document.hidden) return;
  const versao = ++geracao;
  const autorizacao = sessaoVerificada ?? verificacao ?? api("sessao");
  verificacao = null;
  $("[data-admin-erro]").hidden = true;
  $("[data-admin-tentar]").hidden = true;
  texto("[data-admin-mensagem]", "Verificando acesso e consultando pedidos.");
  bloquear(true);
  try {
    // Uma atualização manual pode coincidir com a consulta disparada pelo foco.
    const sessao = await autorizacao;
    if (versao !== geracao) return;

    if (!sessao?.conta || !["admin", "employee"].includes(sessao.permissao))
      throw Object.assign(new Error("Acesso não autorizado."), { status: 403 });
    if (conta && (conta !== sessao.conta || papel !== sessao.permissao)) {
      limpar();
      await carregar({ sessaoVerificada: sessao });
      return;
    }
    conta = sessao.conta;
    papel = sessao.permissao;
    acesso.hidden = true;
    conteudo.hidden = false;
    texto("[data-admin-identidade]", `Conta: ${sessao.conta}`);
    texto(
      "[data-admin-permissao]",
      papel === "admin" ? "Administrador" : "Funcionário · operação de pedidos",
    );
    configurarAbas(papel);
    await carregarPedidos(versao);
    if (versao !== geracao) return;
    const completas = papel !== "admin" || (await carregarAdministracao(versao));
    if (versao !== geracao) return;
    inicializado = true;
    texto(
      "[data-admin-mensagem]",
      completas
        ? "Dados atualizados. Use Atualizar pedidos para consultar novas alterações."
        : "Dados atualizados, exceto campanhas. Use Atualizar campanhas para tentar novamente.",
    );
  } catch (e) {
    if (versao === geracao) {
      const acessoNegado = [401, 403].includes(e.status);
      erro(e, {
        silencioso: acessoNegado && !aposLogin,
        tentar: !acessoNegado,
      });
    }
  } finally {
    if (versao === geracao) bloquear(false);
  }
}
/**
 * Consulta os detalhes sem misturar visitas diferentes.
 * @param {number} numero Número do pedido.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function abrirPedido(numero) {
  if (ocupado || !papel) return;
  const versao = geracao;
  bloquear(true);
  try {
    const pedido = await api("detalhes", { numero });
    if (versao !== geracao) return;
    preencherDetalhes(pedido, preparar);
    detalhes.showModal();
  } catch (e) {
    if (versao === geracao) erro(e);
  } finally {
    if (versao === geracao) bloquear(false);
  }
}
/**
 * Guarda a operação até a confirmação do usuário.
 * @param {Object} operacao Dados da alteração.
 * @param {string} resumo Explicação apresentada.
 * @returns {void}
 */
function preparar(operacao, resumo) {
  if (ocupado || !papel || (papel !== "admin" && operacao.acao !== "situacao")) return;
  const { acao, ...dados } = operacao;
  pendente = { acao, dados: { ...dados, chave: crypto.randomUUID() }, enviada: false };
  $("[data-admin-confirmar-formulario]").reset();
  $("[data-confirmacao-motivo]").hidden = operacao.situacao !== "cancelado";
  $("#motivo-cancelamento").required = operacao.situacao === "cancelado";
  $("[data-confirmacao-erro]").hidden = true;
  $("[data-confirmacao-conflito]").hidden = true;
  $("[data-confirmacao-processando]").hidden = true;
  $("#motivo-cancelamento").disabled = false;
  confirmacao.querySelector('[type="submit"]').textContent = "Confirmar alteração";
  texto("[data-confirmacao-resumo]", resumo);
  confirmacao.showModal();
}
// Uma resposta perdida conserva a mesma chave e o mesmo conteúdo para repetir
// a consulta/escrita idempotente, sem avançar duas situações nem duplicar eventos.
$("[data-admin-confirmar-formulario]").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (ocupado || !pendente) return;
  if (!pendente.enviada && pendente.dados.situacao === "cancelado")
    pendente.dados.motivo = $("#motivo-cancelamento").value.trim();
  pendente.enviada = true;
  const { acao, dados } = pendente;
  const versao = geracao;
  bloquear(true);
  $("[data-confirmacao-processando]").hidden = false;
  $("[data-confirmacao-erro]").hidden = true;
  try {
    await api(acao, dados);
    if (versao !== geracao) return;
    confirmacao.close();
    detalhes.close();
    pendente = null;
    texto("[data-admin-mensagem]", "Alteração confirmada pelo servidor. Atualizando os dados.");
    bloquear(false);
    await carregar();
  } catch (e) {
    if (versao !== geracao) return;
    if ([401, 403].includes(e.status)) erro(e);
    else {
      texto(
        "[data-confirmacao-erro]",
        `${e.message}${!e.status ? " Você pode repetir a mesma operação com segurança." : ""}`,
      );
      $("[data-confirmacao-erro]").hidden = false;
      $("[data-confirmacao-conflito]").hidden = e.status !== 409;
      if (!e.status)
        confirmacao.querySelector('[type="submit"]').textContent = "Conferir resultado da operação";
      if (e.status) pendente = null;
    }
  } finally {
    if (versao === geracao) {
      bloquear(false);
      $("[data-confirmacao-processando]").hidden = true;
      $("#motivo-cancelamento").disabled = Boolean(pendente?.enviada);
      if (!pendente && confirmacao.open)
        confirmacao.querySelector('[type="submit"]').disabled = true;
    }
  }
});
$("[data-admin-login]").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (ocupado) return;
  bloquear(true);
  const versao = geracao;
  try {
    await solicitarAuth("entrar", {
      email: $("#usuario-equipe").value,
      senha: $("#senha-equipe").value,
    });
    if (versao !== geracao) return;
    $("#senha-equipe").value = "";
    bloquear(false);
    await carregar({ aposLogin: true });
  } catch (e) {
    if (versao === geracao) erro(e);
  } finally {
    if (versao === geracao) bloquear(false);
  }
});

$("[data-admin-sair]").addEventListener("click", async () => {
  if (ocupado) return;
  limpar();
  acesso.hidden = false;
  bloquear(true);
  const versao = geracao;
  try {
    await encerrarSessao();
    if (versao !== geracao) return;
    $("[data-admin-erro]").hidden = true;
    $("[data-admin-tentar]").hidden = true;
    $("[data-admin-repetir-saida]").hidden = true;
  } catch (e) {
    if (versao !== geracao) return;
    erro(e);
    $("[data-admin-repetir-saida]").hidden = false;
  } finally {
    if (versao === geracao) bloquear(false);
  }
});
$("[data-admin-repetir-saida]").addEventListener("click", () => $("[data-admin-sair]").click());
$("[data-admin-filtros]").addEventListener("submit", (e) => {
  e.preventDefault();
  if (ocupado) return;
  pagina = 0;
  void carregar();
});
$("[data-admin-hoje]").addEventListener("click", () => {
  if (ocupado) return;
  $("#pedidos-inicio").value = hoje();
  $("#pedidos-fim").value = hoje();
  pagina = 0;
  void carregar();
});
for (const s of ["[data-admin-atualizar]", "[data-admin-tentar]"])
  $(s).addEventListener("click", () => void carregar());
$("[data-admin-anterior]").addEventListener("click", () => {
  if (ocupado || pagina === 0) return;
  pagina--;
  void carregar();
});
$("[data-admin-proxima]").addEventListener("click", () => {
  if (ocupado || !maisPedidos) return;
  pagina++;
  void carregar();
});

iniciarEquipe(preparar);
iniciarDisponibilidade(preparar);
iniciarAtendimento(preparar);
iniciarEntrega(preparar);
iniciarOpcoes(preparar);
iniciarCadastroProdutos(preparar);
iniciarPromocoes(preparar);
iniciarPremios(preparar);

iniciarSuspensaoCupons(preparar, erro, () => papel === "admin" && !ocupado);
/**
 * Um único bloqueio cobre a consulta e o tratamento de falhas de cada aba.
 * @param {Function} consultar Leitura da aba com a geração capturada.
 * @returns {Promise<void>}
 */
async function atualizarAba(consultar) {
  if (ocupado || papel !== "admin" || document.hidden) return;
  const versao = geracao;
  bloquear(true);
  texto("[data-admin-mensagem]", "Consultando dados.");
  try {
    const resultado = await consultar(versao);
    if (versao === geracao)
      texto(
        "[data-admin-mensagem]",
        resultado === false ? "Não foi possível atualizar as campanhas." : "Dados atualizados.",
      );
  } catch (e) {
    if (versao === geracao) erro(e, { tentar: ![401, 403].includes(e.status) });
  } finally {
    if (versao === geracao) bloquear(false);
  }
}
$("[data-campanhas-atualizar]").addEventListener("click", () => atualizarAba(carregarCampanhas));
for (const [aba, consultar] of Object.entries(consultas)) {
  $("[data-" + aba + "-atualizar]").addEventListener("click", () =>
    atualizarAba(async (versao) => {
      await consultar(versao);
      if (versao === geracao && aba === "cadastro-produto") renderizarProdutos();
    }),
  );
}
for (const [botao, delta] of [
  ["anterior", -1],
  ["proxima", 1],
]) {
  $("[data-auditoria-" + botao + "]").addEventListener("click", () => {
    if (delta > 0 ? !maisAuditoria : paginaAuditoria === 0) return;
    void atualizarAba((versao) => carregarAuditoria(versao, paginaAuditoria + delta));
  });
}
$("[data-admin-fechar-detalhes]").addEventListener("click", () => detalhes.close());
$("[data-confirmacao-voltar]").addEventListener("click", () => {
  confirmacao.close();
  pendente = null;
});
for (const dialogo of [detalhes, confirmacao])
  dialogo.addEventListener("cancel", (e) => {
    if (ocupado) e.preventDefault();
  });

// Ao retornar pelo histórico, foco ou outra aba, conferir novamente a autorização.
// Enquanto visível, a consulta de permissão detecta revogação sem carregar pedidos repetidamente.
/**
 * Revalida a permissão sem recarregar pedidos a cada foco.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function conferirAcesso() {
  // Foco e temporizador podem disparar juntos durante a mesma visita.
  if (document.hidden || ocupado || verificacao) return;
  if (!inicializado) {
    await carregar();
    return;
  }
  const versao = geracao;
  verificacao = api("sessao");
  try {
    const sessao = await verificacao;
    if (versao !== geracao) return;
    if (sessao.conta !== conta || sessao.permissao !== papel) {
      limpar();
      await carregar({ sessaoVerificada: sessao });
    }
  } catch (e) {
    if (versao === geracao) erro(e);
  } finally {
    if (versao === geracao) verificacao = null;
  }
}
window.addEventListener("pagehide", limpar);
window.addEventListener("pageshow", () => {
  if (!inicializado) void carregar();
});
window.addEventListener("focus", conferirAcesso);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) limpar();
  else void carregar();
});
setInterval(conferirAcesso, INTERVALO_ACESSO);
$("#pedidos-inicio").value = hoje();
$("#pedidos-fim").value = hoje();
void carregar();
