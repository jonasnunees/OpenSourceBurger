/** @file Coordena a sessão e as transições entre formulário, revisão, registro e comprovante. */
import { formatarPontos } from "./formatacao.js";
import { mountNavigation } from "../components/navegacao.js";
import { carregarProdutos } from "./catalogo-remoto.js";
import { readSelection } from "./selecao-pedido.js";
import { solicitarAuth, observarSessao, verificarSessao } from "./sessao.js";
import { resumoPedido, linkPedido } from "./mensagem-pedido.js";
import { montarResgate } from "./resgate-finalizacao.js";
import { guardarCupomPedido, lerCupomPedido, removerCupomDaUrl } from "./cupom-pedido.js";
import { normalizarCodigo } from "./regras-cupons.js";
import { consultarSituacaoAtendimento } from "./aviso-loja-fechada.js";

import { montarEntrega } from "./entrega-finalizacao.js";
import { montarRevisao } from "./revisao-pedido.js";
import { montarAcompanhamento } from "./acompanhamento-pedido.js";
import {
  criarTentativa,
  lerTentativa,
  guardarTentativa,
  registrarTentativa,
  consultarTentativa,
  encerrarTentativa,
  limparEnviados,
} from "./tentativa-pedido.js";
mountNavigation(document.querySelector("[data-navigation]"));
/**
 * Busca um elemento da finalização.
 * @param {string} seletor Seletor CSS.
 * @returns {?Element} Elemento encontrado.
 */
const $ = (seletor) => document.querySelector(seletor);
const form = $("[data-formulario]");
if (!form) throw new Error("Falta o formulário de finalização.");
/**
 * Localiza um campo pelo nome, inclusive grupos de opções.
 * @param {string} nome Nome do campo.
 * @returns {Element|RadioNodeList|null} Controle ou grupo encontrado.
 */
const campo = (nome) => form.elements.namedItem(nome);
const escolha = $("[data-identificar-pedido]");
const resultado = $("[data-resultado]");

// O bloqueio visual é transitório. A incerteza do registro só termina após resposta da API.
let ocupado = false,
  geracao = 0,
  inicializado = false;
let sessao = "verificando",
  identificacao,
  tentativa,
  incerto = false;
let revisao = null,
  itens = [];
/**
 * @returns {Object|null} Resgate escolhido ou ausência de seleção.
 */
let lerResgate = () => null;
let cupom = "";
/**
 * Atualiza a orientação principal.
 * @param {string} texto Mensagem ao cliente.
 * @returns {void}
 */
const aviso = (texto) => {
  $("[data-aviso]").textContent = texto;
};
/**
 * Mantém orientações da aplicação sem exibir detalhes técnicos de leitura da resposta.
 * @param {unknown} erro Falha durante a operação.
 * @returns {string} Texto para o cliente.
 */
function mensagemPedido(erro) {
  return erro?.constructor === Error
    ? erro.message
    : "Não foi possível conferir o resultado. Tente novamente.";
}
const avisoAtendimento = $("[data-aviso-atendimento]");

const painel = montarRevisao({ $, campo, form });
const { avisoRevisao, avisoRegistro } = painel;
const entrega = montarEntrega({
  $,
  campo,
  /**
   * Consulta a escolha atual sem fixá-la na montagem.
   * @returns {string|undefined} Forma de identificação selecionada.
   */
  identificar: () => identificacao,
  /**
   * Evita gravar endereços durante outra operação.
   * @returns {boolean} Se a conta autenticada pode salvar agora.
   */
  podeSalvar: () => !ocupado && sessao === "autenticado",
  bloquear,
  invalidar,
  mensagemPedido,
});
const acompanhamento = montarAcompanhamento($, () => sessao === "autenticado");
/**
 * Informa fechamento sem impedir a consulta do pedido.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function atualizarAvisoAtendimento() {
  const atual = geracao;
  avisoAtendimento.textContent = "";
  try {
    const { aberta, aceitando } = await consultarSituacaoAtendimento();
    if (atual !== geracao || aberta !== false) return;
    avisoAtendimento.textContent =
      aceitando === false
        ? "Novos pedidos estão temporariamente pausados. Seu carrinho ficará disponível para você voltar depois."
        : "A loja está fechada. Seu carrinho ficará disponível para você voltar no horário de atendimento.";
  } catch {
    // A revisão do pedido ainda consulta o atendimento no servidor.
  }
}
/**
 * Controla os campos conforme a operação e a sessão.
 * @param {boolean} valor Indica operação em curso.
 * @returns {void}
 */
function bloquear(valor) {
  ocupado = valor;
  const aguardaSessao =
    ["verificando", "erro"].includes(sessao) || (identificacao === "conta" && sessao !== "autenticado");
  $("[data-campos]").disabled = valor || incerto || aguardaSessao;
  $("[data-revisar]").disabled = $("[data-campos]").disabled;
  $("[data-registrar]").disabled = valor || !revisao || incerto || aguardaSessao;
  $("[data-editar-pedido]").disabled = $("[data-registrar]").disabled;
  $("[data-retomar]").disabled = valor;
  form.setAttribute("aria-busy", String(valor));
}
/**
 * Descarta uma revisão quando os dados mudam.
 * @returns {void}
 */
function invalidar() {
  revisao = null;
  painel.invalidar();
}
/**
 * Ajusta os campos à modalidade e ao pagamento escolhidos.
 * @returns {void}
 */
function atualizarCampos() {
  entrega.atualizarCampos();
  painel.atualizarPagamento();
}
form.addEventListener("input", () => {
  entrega.cancelarCep();
  invalidar();
  atualizarCampos();
});
form.addEventListener("change", () => {
  invalidar();
  atualizarCampos();
});
/**
 * Busca contato e endereços para a visita atual.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function carregarConta() {
  const atual = geracao;
  $("[data-carregar-conta]").hidden = true;
  aviso("Carregando os dados da sua conta.");
  bloquear(true);
  try {
    const [conta, lista] = await Promise.all([solicitarAuth("conta"), solicitarAuth("enderecos")]);
    if (atual !== geracao) return;
    campo("nome").value = conta.nome;
    campo("telefone").value = conta.telefone || "";
    entrega.mostrarEnderecos(lista.enderecos);
    aviso(
      conta.telefone
        ? "Confira seus dados e revise os valores."
        : "Cadastre seu WhatsApp em Minha conta antes de finalizar o pedido.",
    );
  } catch (e) {
    if (atual === geracao) {
      $("[data-carregar-conta]").hidden = false;
      $("[data-endereco-aviso]").textContent =
        "Não foi possível consultar seus endereços. Tente carregar os dados da conta novamente.";
      aviso(mensagemPedido(e));
    }
  } finally {
    if (atual === geracao) bloquear(false);
  }
}
$("[data-carregar-conta]").addEventListener("click", carregarConta);

/** @param {SubmitEvent} event Envio do formulário.
 * @returns {Promise<void>} Confere valores sem criar uma tentativa de registro.
 */
async function revisar(event) {
  event.preventDefault();
  if (form.hidden || $("[data-campos]").disabled) return;

  const pendencia = entrega.pendencia();
  if (pendencia) {
    avisoRevisao.textContent = pendencia;
    return;
  }
  entrega.cancelarCep();
  const atual = geracao;
  bloquear(true);
  invalidar();
  avisoRevisao.textContent = "Conferindo os dados e valores do pedido.";
  try {
    const conferencia = await painel.consultar(
      { identificacao, itens, cupom, lerResgate },
      entrega.lerEntrega(),
    );
    if (atual !== geracao) return;
    painel.mostrar(conferencia.dados);
    revisao = conferencia;
    aviso("");
  } catch (e) {
    if (atual !== geracao) return;
    revisao = null;
    avisoRevisao.textContent = mensagemPedido(e);
  } finally {
    if (atual === geracao) bloquear(false);
  }
}
form.addEventListener("submit", revisar);
$("[data-editar-pedido]").addEventListener("click", () => {
  invalidar();
  form.hidden = false;
  bloquear(false);
  campo("nome").focus();
});

/**
 * A confirmação comprova o registro, sem presumir aceite da loja. A limpeza
 * é posterior e independente. Só o envio original abre a conversa.
 * @param {Object} pedido Pedido confirmado pelo servidor.
 * @param {boolean} [abrir] Indica abertura do WhatsApp.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function mostrarPedido(pedido, abrir = false) {
  const pagina = geracao;
  const comprovante = resumoPedido(pedido);
  incerto = false;
  form.hidden = true;
  $("[data-retomar]").hidden = true;
  $("[data-comprovante]").textContent = comprovante;
  // O benefício já foi consumido mesmo se a atualização do catálogo falhar.
  if (pedido.dados.cupom?.codigo === lerCupomPedido()) guardarCupomPedido("");
  removerCupomDaUrl();
  cupom = "";
  invalidar();
  form.reset();
  entrega.limparEnderecos();
  itens = [];
  if (pedido.dados.resgate) {
    try {
      const { resultado } = await solicitarAuth("pontos");
      if (pagina !== geracao) return;
      $("[data-comprovante]").textContent +=
        `\nSaldo atual: ${formatarPontos(BigInt(resultado.saldo))} pontos.`;
    } catch {
      if (pagina !== geracao) return;
      $("[data-comprovante]").textContent +=
        "\nResgate registrado. Consulte o saldo atualizado em Meus pontos.";
    }
  }
  $("[data-orientacao-visitante]").hidden = tentativa.identificacao !== "visitante";

  acompanhamento.iniciar(pedido, tentativa);
  $("[data-limpeza]").textContent = "";
  aviso("");
  const acesso = tentativa;
  /** @returns {boolean} Se a limpeza ainda pertence ao comprovante em tela. */
  const vigente = () => pagina === geracao && acesso === tentativa;
  const mensagem = await limparEnviados(pedido, acesso, vigente);
  if (!vigente()) return;
  $("[data-limpeza]").textContent = mensagem;
  // Navega na mesma aba após a gravação, sem depender de pop-up liberado pelo navegador.
  if (abrir) location.assign(linkPedido(pedido));
}

/** @returns {Promise<void>} Bloqueia reenvios até comprovar o registro ou consultar seu resultado. */
async function registrar() {
  if (ocupado || !revisao || incerto) return;
  const atual = geracao;

  const { entrada } = revisao;
  tentativa ??= criarTentativa(entrada.identificacao);
  if (tentativa.identificacao !== entrada.identificacao) {
    aviso("Mantenha a identificação da tentativa anterior para evitar duplicidade.");
    return;
  }
  if (!guardarTentativa(tentativa)) {
    avisoRegistro.textContent = "Habilite o armazenamento desta aba antes de registrar o pedido.";
    return;
  }
  incerto = true;
  bloquear(true);
  avisoRegistro.textContent = "Registrando o pedido.";
  try {
    const r = await registrarTentativa(tentativa, revisao);
    if (atual !== geracao) return;
    await mostrarPedido(r.pedido, true);
  } catch (e) {
    if (atual !== geracao) return;
    const motivo = mensagemPedido(e);
    aviso(motivo + " Consulte o resultado antes de tentar registrar novamente.");
    avisoRegistro.textContent = motivo + " Use “Consultar resultado da tentativa” para conferir o registro.";
    $("[data-retomar]").hidden = false;
    $("[data-retomar]").focus();
  } finally {
    if (atual === geracao) bloquear(false);
  }
}
$("[data-registrar]").addEventListener("click", registrar);
/**
 * Consulta a tentativa anterior antes de permitir novo envio.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function retomar() {
  if (ocupado || !tentativa) return;
  if (tentativa.identificacao === "conta" && sessao !== "autenticado") {
    aviso("Entre na mesma conta para consultar o pedido.");
    return;
  }
  const atual = geracao;
  incerto = true;
  bloquear(true);
  try {
    const r = await consultarTentativa(tentativa);
    if (atual !== geracao) return;
    if (r.pedido) await mostrarPedido(r.pedido);
    else {
      incerto = false;
      invalidar();
      // Só substitui o aviso se o formulário desta visita estiver pronto.
      if (!(await preparar()) || atual !== geracao) return;
      if (identificacao === "visitante")
        aviso("Nenhum registro encontrado para esta tentativa. Confira os dados e revise novamente.");
    }
  } catch (e) {
    if (atual === geracao)
      aviso(
        mensagemPedido(e) +
          " Nenhum novo pedido será enviado. Se necessário, entre na mesma conta para consultar.",
      );
  } finally {
    if (atual === geracao) bloquear(false);
  }
}
$("[data-retomar]").addEventListener("click", retomar);
$("[data-verificar-sessao]").addEventListener("click", () => void iniciar());
$("[data-voltar-inicio]").addEventListener("click", (evento) => {
  try {
    encerrarTentativa();
    geracao++;
    acompanhamento.encerrar();
    tentativa = null;
  } catch {
    evento.preventDefault();
    aviso("Não foi possível encerrar o acesso a esta tentativa.");
  }
});

/**
 * Separa erros da consulta do catálogo das falhas posteriores.
 * @param {boolean} [visitanteEscolhido] Indica escolha explícita de visitante.
 * @returns {Promise<boolean>} Se o formulário ficou disponível.
 */
async function preparar(visitanteEscolhido = false) {
  const atual = geracao;
  let produtos;
  // Só a consulta remota pode atribuir a falha ao catálogo.
  try {
    produtos = await carregarProdutos();
  } catch {
    if (atual === geracao) mostrarFalhaCatalogo();
    return false;
  }
  if (atual !== geracao) return false;
  try {
    return await prepararFormulario(produtos, visitanteEscolhido, atual);
  } catch {
    if (atual === geracao) {
      form.hidden = true;
      aviso("Não foi possível preparar a finalização. Recarregue a página para tentar novamente.");
    }
    return false;
  }
}

/**
 * Restaura itens e prepara os campos conforme a identificação.
 * @param {Object[]} produtos Catálogo atual.
 * @param {boolean} visitanteEscolhido Escolha explícita.
 * @param {number} atual Geração da visita.
 * @returns {Promise<boolean>} Se a visita ainda pode exibir o formulário.
 */
async function prepararFormulario(produtos, visitanteEscolhido, atual) {
  itens = readSelection(produtos);
  if (sessao === "verificando") await verificarSessao();
  if (atual !== geracao || !["autenticado", "visitante", "pendente"].includes(sessao)) return false;
  if (!tentativa && sessao !== "autenticado" && !visitanteEscolhido) {
    cupom = "";
    guardarCupomPedido("");
    aviso("");
    escolha.hidden = false;
    return false;
  }
  identificacao = tentativa?.identificacao ?? (sessao === "autenticado" ? "conta" : "visitante");
  const conta = identificacao === "conta";
  const prepararResgate = await montarResgate(form, produtos, conta);
  if (atual !== geracao || (conta && sessao !== "autenticado")) return false;
  lerResgate = prepararResgate();
  escolha.hidden = true;
  $("[data-identificacao]").textContent = conta ? "Pedido vinculado à sua conta." : "Pedido como visitante.";
  $("[data-retomar]").hidden = true;
  form.hidden = false;
  atualizarCampos();
  bloquear(false);
  if (conta) await carregarConta();
  else aviso("Preencha os dados e revise os valores.");
  return atual === geracao && !form.hidden;
}
/**
 * Orienta a recarga quando o catálogo não está disponível.
 * @returns {void}
 */
function mostrarFalhaCatalogo() {
  aviso("Não foi possível carregar o catálogo. Recarregue a página; sua seleção foi preservada.");
}
$("[data-continuar-visitante]").addEventListener("click", async () => {
  if (escolha.hidden || !["visitante", "pendente"].includes(sessao)) return;
  escolha.hidden = true;
  aviso("Preparando finalização.");
  const atual = geracao;
  if ((await preparar(true)) && atual === geracao && identificacao === "visitante" && !form.hidden)
    campo("nome").focus();
});
/**
 * Confere a sessão antes de retomar ou iniciar a finalização.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function iniciar() {
  inicializado = false;
  escolha.hidden = true;
  ocupado = false;
  entrega.cancelarCep();
  const atual = ++geracao;
  await verificarSessao();
  if (atual !== geracao) return;
  if (!["autenticado", "visitante", "pendente"].includes(sessao)) return;
  inicializado = true;
  const codigoUrl = normalizarCodigo(new URLSearchParams(location.search).get("cupom"));
  const conta = sessao === "autenticado";
  cupom = conta ? codigoUrl || lerCupomPedido() : "";
  // Se não for possível salvar o código, a URL ainda permite recarregar a revisão.
  if (!codigoUrl || !conta || guardarCupomPedido(codigoUrl)) removerCupomDaUrl();
  tentativa = lerTentativa();
  identificacao = tentativa?.identificacao;
  $("[data-entrar]").hidden = !tentativa || conta;
  if (tentativa) {
    incerto = true;
    $("[data-retomar]").hidden = false;
    await retomar();
  } else if (conta) {
    await preparar();
  } else {
    aviso("");
    escolha.hidden = false;
  }
}
// Oculta e limpa conteúdo pessoal no histórico. Respostas de uma visita anterior são ignoradas.
window.addEventListener("pagehide", () => {
  geracao++;
  ocupado = false;
  cupom = "";
  tentativa = null;
  invalidar();
  itens = [];
  incerto = false;
  inicializado = false;
  identificacao = undefined;
  escolha.hidden = true;
  $("[data-entrar]").hidden = true;
  entrega.limparEnderecos();
  lerResgate = () => null;
  form.reset();
  form.hidden = true;
  $("[data-resultado]").hidden = true;
  $("[data-revisao]").hidden = true;
  acompanhamento.encerrar();
  $("[data-comprovante]").textContent = "";
  $("[data-resumo]").textContent = "";
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) {
    void iniciar();
    void atualizarAvisoAtendimento();
  }
});
/**
 * Uma tentativa iniciada como visitante mantém sua identidade mesmo após
 * login em outra aba. Antes do registro, a conta assume a finalização.
 * @returns {void}
 */
function atualizarContaAutenticada() {
  if (!tentativa && identificacao === "visitante" && (!form.hidden || revisao)) {
    invalidar();
    form.hidden = true;
    void iniciar();
    return;
  }
  const aguardandoConta =
    identificacao === "conta" && form.hidden && !revisao && resultado.hidden && !ocupado;
  if ((!tentativa && !identificacao) || aguardandoConta) void iniciar();
}

// A sessão pode expirar em outra aba. O comprovante só volta após consulta autorizada.
observarSessao((estado) => {
  sessao = estado.tipo;
  $("[data-verificar-sessao]").hidden = estado.tipo !== "erro";
  const semConta = ["visitante", "pendente"].includes(sessao);
  $("[data-entrar]").hidden = !semConta || (!tentativa && identificacao !== "conta");
  if (semConta) {
    cupom = "";
    guardarCupomPedido("");
  }
  if (!inicializado) {
    aviso(sessao === "erro" ? estado.mensagem : "Preparando finalização.");
    return;
  }
  bloquear(ocupado);
  if (sessao === "verificando") return;
  if (sessao === "autenticado") {
    atualizarContaAutenticada();
    return;
  }
  if (sessao === "erro") {
    escolha.hidden = true;
    aviso(estado.mensagem);
  }
  if (identificacao !== "conta") return;
  geracao++;
  ocupado = false;
  invalidar();
  form.hidden = true;
  $("[data-resultado]").hidden = true;
  acompanhamento.encerrar();
  $("[data-comprovante]").textContent = "";
  form.reset();
  entrega.limparEnderecos();
  aviso(
    sessao === "erro"
      ? estado.mensagem
      : "Entre novamente na mesma conta para continuar ou recuperar o pedido registrado.",
  );
});
void iniciar();
void atualizarAvisoAtendimento();
