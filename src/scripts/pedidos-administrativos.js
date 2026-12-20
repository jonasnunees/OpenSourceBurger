/** @file Lista, indicadores e histórico de pedidos autorizados. */
import { $, texto, tempo, data } from "./interface-administrativa.js";
import { dinheiro } from "./mensagem-pedido.js";
import { situacoesPedido, proximasSituacoes } from "./regras-administracao.js";
/** Monta a página sem incluir o registro extra de paginação.
 * @param {Object[]} pedidos Registros visíveis.
 * @param {number} pagina Índice a partir de zero.
 * @param {Function} abrirPedido Consulta protegida de detalhes.
 * @returns {void}
 */
export function preencherPedidos(pedidos, pagina, abrirPedido) {
  const lista = $("[data-admin-pedidos]");
  lista.replaceChildren();
  for (const pedido of pedidos) {
    const item = $("#modelo-admin-pedido").content.cloneNode(true);
    texto("[data-pedido-numero]", "#" + pedido.numero, item);
    texto("[data-pedido-cliente]", pedido.nome, item);
    texto("[data-pedido-situacao]", situacoesPedido[pedido.situacao], item);
    texto(
      "[data-pedido-modalidade]",
      pedido.modalidade === "entrega" ? "Entrega" : "Retirada",
      item,
    );
    texto("[data-pedido-total]", dinheiro(pedido.total), item);
    tempo(item.querySelector("time"), pedido.criadoEm);
    item.querySelector("article").dataset.situacao = pedido.situacao;
    item.querySelector("button").disabled = false;
    item.querySelector("button").addEventListener("click", () => void abrirPedido(pedido.numero));
    lista.append(item);
  }
  $("[data-admin-pedidos-vazio]").hidden = pedidos.length > 0;
  texto("[data-admin-pagina]", `Página ${pagina + 1}`);
}
/** Os indicadores abrangem todo o período, independentemente da página.
 * @param {Object} resumo Totais do servidor.
 * @returns {void}
 */
export function preencherResumo(resumo) {
  const dl = $("[data-admin-resumo]");
  dl.replaceChildren();
  for (const [titulo, valor] of [
    ["Pedidos no período", resumo.quantidade],
    ["Em andamento", resumo.andamento],
    ["Concluídos", resumo.concluidos],
    ["Cancelados", resumo.cancelados],
    ["Valor dos pedidos concluídos", dinheiro(resumo.valorConcluidos)],
  ]) {
    const dt = document.createElement("dt"),
      dd = document.createElement("dd");
    dt.textContent = titulo;
    dd.textContent = valor;
    dl.append(dt, dd);
  }
}
/** Expõe apenas as próximas situações de acordo com a modalidade.
 * @param {Object} pedido Detalhes autorizados.
 * @param {Function} preparar Abre a revisão da transição.
 * @returns {void}
 */
export function preencherDetalhes(pedido, preparar) {
  const d = pedido.dados;
  texto(
    "[data-detalhes-cupom]",
    d.cupom ? `${d.cupom.codigo}: ${dinheiro(d.cupom.desconto)}` : "Sem cupom",
  );
  texto("[data-detalhes-numero]", "#" + pedido.numero);
  texto("[data-detalhes-situacao]", situacoesPedido[pedido.situacao]);
  $("[data-detalhes-situacao]").dataset.situacao = pedido.situacao;
  tempo($("[data-detalhes-data]"), pedido.criadoEm);
  texto("[data-detalhes-nome]", d.nome);
  texto("[data-detalhes-whatsapp]", d.telefone);
  texto("[data-detalhes-modalidade]", d.modalidade === "entrega" ? "Entrega" : "Retirada");
  const endereco = $("[data-detalhes-endereco]");
  endereco.hidden = !d.endereco;
  endereco.textContent = d.endereco ? Object.values(d.endereco).filter(Boolean).join(" · ") : "";
  texto("[data-detalhes-observacao]", d.observacoes || "Nenhuma observação geral.");
  for (const campo of ["subtotal", "taxa", "total"])
    texto(`[data-detalhes-${campo}]`, dinheiro(d[campo]));
  texto(
    "[data-detalhes-pagamento]",
    `${d.pagamento.forma}${d.pagamento.bandeira ? " · " + d.pagamento.bandeira : ""}`,
  );
  texto(
    "[data-detalhes-troco]",
    d.pagamento.precisaTroco ? "Para " + dinheiro(d.pagamento.trocoPara) : "Não solicitado",
  );
  const itens = $("[data-detalhes-itens]");
  itens.replaceChildren();
  if (d.resgate) {
    const premio = document.createElement("li");
    premio.textContent = `Prêmio: ${d.resgate.nome} — ${d.resgate.produto} — ${d.resgate.description || "Sem opções"} — ${d.resgate.pontos} pontos utilizados.${pedido.situacao === "cancelado" ? " Pontos devolvidos." : ""}`;
    itens.append(premio);
  }
  for (const i of d.itens) {
    const item = $("#modelo-admin-item").content.cloneNode(true);
    for (const [campo, valor] of [
      ["nome", i.nome],
      ["quantidade", i.quantity],
      ["unitario", dinheiro(i.price)],
      ["total", dinheiro(i.price * i.quantity)],
    ])
      texto(`[data-item-${campo}]`, valor, item);
    const opcoes = document.createElement("li");
    opcoes.textContent = i.description || "Sem opções";
    item.querySelector("[data-item-opcoes]").append(opcoes);
    texto("[data-item-observacao]", i.notes, item);
    item.querySelector("[data-item-observacao]").hidden = !i.notes;
    itens.append(item);
  }
  const historico = $("[data-detalhes-historico]");
  historico.replaceChildren();
  const registro = document.createElement("li");
  registro.textContent = `Registrado no site · ${data(pedido.criadoEm)}`;
  historico.append(registro);
  for (const evento of pedido.historico) {
    const item = $("#modelo-admin-evento").content.cloneNode(true);
    texto(
      "[data-evento-descricao]",
      `${situacoesPedido[evento.anterior]} → ${situacoesPedido[evento.situacao]}`,
      item,
    );
    texto("[data-evento-autor]", `Equipe: ${evento.autor}`, item);
    tempo(item.querySelector("time"), evento.criadoEm);
    texto("[data-evento-motivo]", evento.motivo, item);
    item.querySelector("[data-evento-motivo]").hidden = !evento.motivo;
    historico.append(item);
  }
  const acoes = $("[data-detalhes-acoes]");
  acoes.replaceChildren();
  for (const situacao of proximasSituacoes(pedido.situacao, d.modalidade)) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.dataset.situacao = situacao;
    botao.textContent = situacoesPedido[situacao];
    botao.addEventListener("click", () =>
      preparar(
        {
          acao: "situacao",
          numero: pedido.numero,
          versao: pedido.versao,
          situacao,
          motivo: "",
        },
        `Pedido #${pedido.numero}: ${situacoesPedido[situacao]}?`,
      ),
    );
    acoes.append(botao);
  }
}
