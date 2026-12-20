/** @file Busca, disponibilidade e revisão de preços por produto ou variante. */
import { $, texto } from "./interface-administrativa.js";
import { produtoArquivado } from "./cadastro-produtos-administrativo.js";
import { precoEmCentavos } from "./regras-administracao.js";
import { dinheiro } from "./mensagem-pedido.js";
let produtos = [],
  preparar;
/** Vincula busca e revisão à confirmação comum.
 * @param {Function} confirmar Recebe a proposta e o resumo.
 * @returns {void}
 */
export function iniciarDisponibilidade(confirmar) {
  preparar = confirmar;
  $("#busca-produtos").addEventListener("input", renderizarProdutos);
  $("#situacao-produtos").addEventListener("change", renderizarProdutos);
}
/** Substitui os preços somente após a leitura autorizada.
 * @param {Object[]} dados Catálogo protegido.
 * @returns {void}
 */
export function preencherProdutos(dados) {
  produtos = dados;
  renderizarProdutos();
}
/** Descarta os preços e filtros da visita encerrada.
 * @returns {void}
 */
export function limparProdutos() {
  produtos = [];
  $("#busca-produtos").value = "";
  $("#situacao-produtos").value = "";
  texto("[data-admin-produtos-mensagem]", "");
}
/** Filtra os produtos já carregados sem consultar o servidor.
 * @returns {void}
 */
export function renderizarProdutos() {
  const busca = $("#busca-produtos")
    .value.normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
  const lista = $("[data-admin-produtos]");
  lista.replaceChildren();
  const filtrados = produtos.filter((p) =>
    p.nome
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .includes(busca),
  );
  const situacao = $("#situacao-produtos").value;
  const visiveis = filtrados.filter(
    (p) => !situacao || p.disponivel === (situacao === "disponivel"),
  );
  for (const produto of visiveis) {
    const item = $("#modelo-admin-produto").content.cloneNode(true);
    texto("[data-produto-nome]", produto.nome, item);
    texto(
      "[data-produto-disponibilidade]",
      produto.disponivel ? "Disponível" : "Indisponível",
      item,
    );
    item.querySelector("article").dataset.disponivel = String(produto.disponivel);
    const botao = item.querySelector("button");
    botao.disabled = false;
    botao.textContent = produto.disponivel ? "Pausar vendas" : "Reativar vendas";
    botao.setAttribute("aria-label", `${botao.textContent}: ${produto.nome}`);
    botao.dataset.produtoId = produto.id;
    if (produtoArquivado(produto.id)) {
      botao.disabled = true;
      botao.textContent = "Produto arquivado";
      texto("[data-produto-disponibilidade]", "Arquivado", item);
    }
    botao.addEventListener("click", () =>
      preparar(
        {
          acao: "disponibilidade",
          id: produto.id,
          anterior: produto.disponivel,
          disponivel: !produto.disponivel,
        },
        `${botao.textContent}: ${produto.nome}?`,
      ),
    );
    // Cada tamanho que substitui o preço base tem seu próprio valor comercial.
    for (const alvo of produto.precos ?? []) {
      const form = document.createElement("form"),
        label = document.createElement("label");
      const input = document.createElement("input"),
        revisar = document.createElement("button");
      const aviso = document.createElement("p");
      aviso.setAttribute("role", "alert");
      label.textContent = `${alvo.nome} — atual: ${dinheiro(alvo.preco)}. Novo preço (R$)`;
      input.type = "text";
      input.inputMode = "decimal";
      input.required = true;
      input.maxLength = 11;
      input.value = (alvo.preco / 100).toFixed(2).replace(".", ",");
      revisar.type = "submit";
      revisar.textContent = "Revisar preço";
      revisar.setAttribute("aria-label", `Revisar preço: ${produto.nome}, ${alvo.nome}`);
      label.append(input);
      form.append(label, revisar, aviso);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        try {
          const preco = precoEmCentavos(input.value);
          if (preco === alvo.preco) throw new Error("O preço informado é igual ao atual.");
          aviso.textContent = "";
          preparar(
            {
              acao: "preco",
              id: produto.id,
              versao: produto.versao,
              grupo: alvo.grupo,
              opcao: alvo.opcao,
              anterior: alvo.preco,
              preco,
            },
            `${produto.nome} — ${alvo.nome}: alterar de ${dinheiro(alvo.preco)} para ${dinheiro(preco)}? Pedidos registrados mantêm seus valores.`,
          );
        } catch (e) {
          aviso.textContent = e.message;
          input.focus();
        }
      });
      item.querySelector("[data-produto-precos]").append(form);
    }
    lista.append(item);
  }
  texto(
    "[data-admin-produtos-mensagem]",
    produtos.length
      ? `${visiveis.length} de ${produtos.length} produto(s) encontrado(s).${visiveis.length ? "" : " Altere a busca ou a situação de venda."}`
      : "Nenhum produto cadastrado.",
  );
}
