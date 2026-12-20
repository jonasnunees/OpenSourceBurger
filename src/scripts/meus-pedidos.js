/** @file Histórico e detalhes registrados no momento de cada compra. */
import { controleDeRecusa, protegerPaginaPessoal } from "./acesso-pessoal.js";
import { observarSessao, solicitarAuth, verificarSessao } from "./sessao.js";
import { mountNavigation } from "../components/navegacao.js";
import { dinheiro, linkPedido } from "./mensagem-pedido.js";
import { situacoesPedido } from "./regras-administracao.js";
mountNavigation(document.querySelector("[data-navigation]"));
protegerPaginaPessoal();
const lista = document.querySelector("[data-pedidos-lista]");
const mensagem = document.querySelector("[data-pedidos-mensagem]");
const tentar = document.querySelector("[data-pedidos-tentar]");
const historico = document.querySelector("[data-pedidos-historico]");
const vazio = document.querySelector("[data-pedidos-vazio]");
const recusa = controleDeRecusa();
/** @param {string} valor Instante registrado.
 * @returns {string} Data e hora locais da loja. */
const dataFormatada = (valor) =>
  new Date(valor).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
let geracao = 0;
tentar.addEventListener("click", () => {
  recusa.reiniciar();
  void verificarSessao();
});

// Todo texto comercial vem do registro autorizado, sem consultar o catálogo atual.
/** @param {Object} pedido Registro da compra.
 * @returns {DocumentFragment} Cartão com detalhes. */
function montarPedido(pedido) {
  const cartao = document
    .querySelector("#modelo-pedido")
    .content.cloneNode(true);
  /** @param {string} seletor Destino no cartão.
   * @param {string} texto Valor formatado.
   * @returns {void} */
  const preencher = (seletor, texto) => {
    cartao.querySelector(seletor).textContent = texto;
  };
  const dados = pedido.dados;
  preencher("[data-pedido-numero]", `#${pedido.numero}`);
  preencher("[data-pedido-numero-detalhes]", `#${pedido.numero}`);
  preencher("[data-pedido-data]", dataFormatada(pedido.criadoEm));
  cartao.querySelector("time").dateTime = pedido.criadoEm;
  preencher(
    "[data-pedido-situacao]",
    situacoesPedido[pedido.situacao] ?? "Situação indisponível",
  );
  preencher(
    "[data-pedido-modalidade]",
    dados.modalidade === "entrega" ? "Entrega" : "Retirada",
  );
  preencher("[data-pedido-total]", dinheiro(dados.total));
  const itens = cartao.querySelector("[data-pedido-itens]");
  for (const item of dados.itens) itens.append(montarItem(item));
  montarDetalhes(cartao.querySelector("details"), pedido);
  return cartao;
}
/** @param {Object} item Produto com preço e opções históricos.
 * @returns {DocumentFragment} Linha da compra. */
function montarItem(item) {
  const modelo = document
    .querySelector("#modelo-item-pedido")
    .content.cloneNode(true);
  /** @param {string} campo Seletor no item.
   * @param {string|number} valor Conteúdo registrado.
   * @returns {void} */
  const texto = (campo, valor) => {
    modelo.querySelector(campo).textContent = valor;
  };
  texto("[data-pedido-item-nome]", item.nome);
  texto("[data-pedido-item-quantidade]", item.quantity);
  texto("[data-pedido-item-total]", dinheiro(item.price * item.quantity));
  const opcoes = modelo.querySelector("[data-pedido-item-opcoes]");
  opcoes.hidden = false;
  const linha = document.createElement("li");
  linha.textContent = `${dinheiro(item.price)} por unidade. ${item.description || "Sem personalizações."}`;
  opcoes.append(linha);
  if (item.notes) {
    const observacao = modelo.querySelector("[data-pedido-item-observacao]");
    observacao.hidden = false;
    observacao.textContent = `Observação: ${item.notes}`;
  }
  return modelo;
}
/** @param {HTMLElement} detalhes Área expansível.
 * @param {Object} pedido Compra e eventos registrados.
 * @returns {void} */
function montarDetalhes(detalhes, pedido) {
  const dados = pedido.dados;
  /** @param {string} texto Linha dos detalhes.
   * @returns {void} */
  const paragrafo = (texto) => {
    const p = document.createElement("p");
    p.textContent = texto;
    detalhes.append(p);
  };
  if (dados.endereco) {
    const endereco = dados.endereco;
    paragrafo(
      `Entrega para ${endereco.recipient}: ${endereco.street}, ${endereco.number}, ${endereco.neighborhood}, ${endereco.city}/${endereco.state}. CEP ${endereco.postalCode}.`,
    );
    if (endereco.complement) paragrafo(`Complemento: ${endereco.complement}`);
    if (endereco.reference) paragrafo(`Referência: ${endereco.reference}`);
  }
  if (dados.resgate)
    paragrafo(
      `Prêmio: ${dados.resgate.nome} — ${dados.resgate.produto} — ${dados.resgate.description || "Sem opções"} — ${dados.resgate.pontos} pontos utilizados.${pedido.situacao === "cancelado" ? " Pontos devolvidos." : ""}`,
    );
  if (dados.cupom)
    paragrafo(
      `Cupom ${dados.cupom.codigo}: desconto de ${dinheiro(dados.cupom.desconto)}`,
    );
  paragrafo(
    `Subtotal: ${dinheiro(dados.subtotal)} • Taxa de entrega: ${dinheiro(dados.taxa)} • Total: ${dinheiro(dados.total)}`,
  );
  paragrafo(
    `Pagamento no recebimento/retirada: ${dados.pagamento.forma}${dados.pagamento.bandeira ? " / " + dados.pagamento.bandeira : ""}.`,
  );
  if (dados.pagamento.forma === "dinheiro")
    paragrafo(
      dados.pagamento.precisaTroco
        ? `Troco para ${dinheiro(dados.pagamento.trocoPara)}.`
        : "Não precisa de troco.",
    );
  if (dados.observacoes)
    paragrafo(`Observações do pedido: ${dados.observacoes}`);
  const titulo = document.createElement("h3");
  titulo.textContent = "Histórico de situações";
  detalhes.append(titulo);
  paragrafo(`Registrado em ${dataFormatada(pedido.criadoEm)}.`);
  for (const evento of pedido.historico ?? [])
    paragrafo(
      `${situacoesPedido[evento.situacao] ?? "Situação indisponível"} — ${dataFormatada(evento.criadoEm)}${evento.motivo ? ": " + evento.motivo : ""}`,
    );
  const link = document.createElement("a");
  link.textContent = "Abrir mensagem no WhatsApp (nova aba)";
  link.href = linkPedido(pedido);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  detalhes.append(link);
  paragrafo(
    "Toque em Enviar no WhatsApp e confirme o atendimento com a loja. Para solicitar cancelamento, fale com a loja pelo WhatsApp ou presencialmente.",
  );
}

// Uma mudança de sessão invalida respostas anteriores e remove dados pessoais.
observarSessao(atualizarHistorico);
/** @param {Object} estado Sessão que autoriza a consulta.
 * @returns {Promise<void>} Histórico atualizado ou nova tentativa disponível. */
async function atualizarHistorico(estado) {
  const atual = ++geracao;
  lista.replaceChildren();
  mensagem.textContent = "";
  tentar.hidden = true;
  historico.hidden = true;
  vazio.hidden = true;
  lista.setAttribute("aria-busy", "false");
  if (estado.tipo !== "autenticado") return;
  mensagem.textContent = "Consultando seus pedidos.";
  lista.setAttribute("aria-busy", "true");
  try {
    const { pedidos } = await solicitarAuth("pedidos");
    if (atual !== geracao) return;
    if (!Array.isArray(pedidos))
      throw new Error(
        "Resposta inválida ao consultar os pedidos. Tente novamente.",
      );
    // Montar fora da lista evita mostrar resultados parciais em caso de falha.
    const fragmento = document.createDocumentFragment();
    for (const pedido of pedidos) fragmento.append(montarPedido(pedido));
    lista.replaceChildren(fragmento);
    recusa.reiniciar();
    historico.hidden = !pedidos.length;
    vazio.hidden = !!pedidos.length;
    mensagem.textContent = pedidos.length
      ? "Até 50 pedidos mais recentes. Situações informadas pela equipe na última consulta."
      : "Consulta concluída. Nenhum pedido registrado por esta versão na sua conta.";
    tentar.textContent = "Atualizar pedidos";
    tentar.hidden = false;
  } catch (erro) {
    if (atual !== geracao) return;

    mensagem.textContent = erro.message;
    tentar.textContent = "Tentar consultar novamente";
    tentar.hidden = false;
    recusa.tratar(erro);
  } finally {
    if (atual === geracao) lista.setAttribute("aria-busy", "false");
  }
}
