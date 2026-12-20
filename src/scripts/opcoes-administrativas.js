/** @file Gestão de grupos de opções e adicionais. */
import { $, aoRevisar } from "./interface-administrativa.js";
import { validarGrupoOpcoes } from "./regras-opcoes.js";
import { taxaEmCentavos } from "./regras-entrega.js";
import { dinheiro } from "./mensagem-pedido.js";
const form = $("[data-opcoes-form]");
let produtos = [],
  produto = null,
  grupo = null;
/** Descarta os dados da visita anterior.
 * @returns {void}
 */
export function limparOpcoes() {
  produtos = [];
  produto = null;
  grupo = null;
  form.reset();
  for (const s of ["[data-opcoes-produto]", "[data-opcoes-grupo]", "[data-opcoes-itens]"])
    $(s).replaceChildren();
  $("[data-opcoes-status]").textContent = "";
  $("[data-opcoes-editor]").hidden = true;
}
/** Inclui uma escolha preservando seu identificador.
 * @param {Object} opcao Escolha do grupo.
 * @returns {void}
 */
function adicionarLinha(opcao) {
  const linha = document.createElement("fieldset"),
    legenda = document.createElement("legend");
  linha.dataset.opcaoId = opcao.id;
  legenda.textContent = "Opção";
  linha.append(legenda);
  for (const [nome, texto, tipo, valor] of [
    ["name", "Nome", "text", opcao.name],
    ["price", "Preço (R$)", "text", (opcao.price / 100).toFixed(2).replace(".", ",")],
    ["available", "Disponível para escolha", "checkbox", opcao.available],
    [
      "exclusive",
      "Escolha isolada: não combina com outras deste grupo",
      "checkbox",
      opcao.exclusive,
    ],
  ]) {
    const label = document.createElement("label"),
      input = document.createElement("input");
    label.textContent = texto;
    input.type = tipo;
    input.dataset.campo = nome;
    if (tipo === "checkbox") input.checked = valor;
    else {
      input.value = valor;
      input.required = true;
      input.maxLength = nome === "price" ? 11 : 100;
      if (nome === "price") input.inputMode = "decimal";
    }
    label.append(input);
    linha.append(label);
  }
  $("[data-opcoes-itens]").append(linha);
}
/** Localiza o grupo dentro do produto selecionado.
 * @returns {void}
 */
function escolherGrupo() {
  grupo = produto?.grupos.find((g) => g.id === $("[data-opcoes-grupo]").value) ?? null;
  preencherEditor();
}
/** Atualiza a apresentação de grupos de opções e adicionais.
 * @returns {void}
 */
function preencherEditor() {
  $("[data-opcoes-itens]").replaceChildren();
  $("[data-opcoes-editor]").hidden = !grupo;
  if (!grupo) {
    $("[data-opcoes-status]").textContent = "Este produto não possui grupos de opções cadastrados.";
    return;
  }
  form.elements.nome.value = grupo.name;
  form.elements.minimo.value = grupo.minSelections;
  form.elements.maximo.value = grupo.maxSelections;
  $("[data-opcoes-tipo]").textContent = grupo.replacesBasePrice
    ? "Tamanho ou variante: substitui o preço do produto e exige exatamente uma escolha."
    : "Opções e adicionais: preços são somados ao valor do produto. Zero representa opção sem custo.";
  grupo.options.forEach(adicionarLinha);
  $("[data-opcoes-status]").textContent = "Edite o grupo e revise antes de salvar.";
}
/** Restringe os grupos ao produto escolhido.
 * @returns {void}
 */
function escolherProduto() {
  produto = produtos.find((p) => p.id === $("[data-opcoes-produto]").value) ?? null;
  $("[data-opcoes-grupo]").replaceChildren();
  for (const g of produto?.grupos ?? []) {
    const option = document.createElement("option");
    option.value = g.id;
    option.textContent = g.name;
    $("[data-opcoes-grupo]").append(option);
  }
  escolherGrupo();
}
/** Atualiza a apresentação de grupos de opções e adicionais.
 * @param {Object[]} dados Resultado autorizado.
 * @returns {void}
 */
export function preencherOpcoes(dados) {
  const anterior = produto?.id;
  produtos = dados;
  $("[data-opcoes-produto]").replaceChildren();
  for (const p of produtos) {
    const option = document.createElement("option");
    option.value = p.id;
    option.textContent = p.nome;
    $("[data-opcoes-produto]").append(option);
  }
  if (produtos.some((p) => p.id === anterior)) $("[data-opcoes-produto]").value = anterior;
  escolherProduto();
}
/** Vincula a revisão à confirmação administrativa.
 * @param {Function} preparar Abre a revisão da operação.
 * @returns {void}
 */
export function iniciarOpcoes(preparar) {
  $("[data-opcoes-novo-grupo]").addEventListener("click", () => {
    if (!produto) return;
    if (produto.grupos.length >= 20) {
      $("[data-opcoes-status]").textContent = "O produto permite até 20 grupos.";
      return;
    }
    grupo = {
      id: "grupo-" + crypto.randomUUID(),
      name: "Adicionais",
      minSelections: 0,
      maxSelections: 1,
      options: [],
    };
    preencherEditor();
    adicionarLinha({
      id: "op-" + crypto.randomUUID(),
      name: "",
      price: 0,
      available: true,
      exclusive: false,
    });
  });
  $("[data-opcoes-produto]").addEventListener("change", escolherProduto);
  $("[data-opcoes-grupo]").addEventListener("change", escolherGrupo);
  $("[data-opcoes-adicionar]").addEventListener("click", () => {
    if ($("[data-opcoes-itens]").children.length >= 30) {
      $("[data-opcoes-status]").textContent = "O grupo permite até 30 opções.";
      return;
    }
    adicionarLinha({
      id: "op-" + crypto.randomUUID(),
      name: "",
      price: 0,
      available: true,
      exclusive: false,
    });
    $("[data-opcoes-itens]").lastElementChild.querySelector("input").focus();
  });
  aoRevisar(form, $("[data-opcoes-status]"), () => {
    if (!produto || !grupo) return;

    const alterado = {
      ...grupo,
      name: form.elements.nome.value.trim(),
      minSelections: Number(form.elements.minimo.value),
      maxSelections: Number(form.elements.maximo.value),
      options: [...$("[data-opcoes-itens]").children].map((linha) => {
        /** Busca o controle na linha da escolha atual.
         * @param {string} k Campo da opção.
         * @returns {HTMLElement}
         */
        const campo = (k) => linha.querySelector(`[data-campo="${k}"]`);
        return {
          id: linha.dataset.opcaoId,
          name: campo("name").value.trim(),
          price: taxaEmCentavos(campo("price").value),
          available: campo("available").checked,
          exclusive: campo("exclusive").checked,
        };
      }),
    };
    validarGrupoOpcoes(alterado);
    if (JSON.stringify(alterado) === JSON.stringify(grupo))
      throw new Error("Nenhuma alteração informada.");
    preparar(
      {
        acao: "salvar_opcoes",
        id: produto.id,
        versao: produto.versao,
        grupo: alterado,
      },
      `${produto.nome}: ${alterado.name}. Escolher de ${alterado.minSelections} a ${alterado.maxSelections}. ${alterado.options.map((o) => `${o.name}: ${dinheiro(o.price)}, ${o.available ? "disponível" : "indisponível"}${o.exclusive ? ", escolha isolada" : ""}`).join("; ")}. Pedidos registrados mantêm seus valores e escolhas.`,
    );
  });
}
