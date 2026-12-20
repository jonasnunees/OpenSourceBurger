/** @file Gestão de prêmios e seus vínculos comerciais. */
import { $, aoRevisar } from "./interface-administrativa.js";
import { validarPremio } from "./regras-premios.js";
import { priceRewards } from "./regras-de-fidelidade.js";
const form = $("[data-premio-form]");
let premios = [],
  catalogo = [],
  atual = null;
/** Descarta os dados da visita anterior.
 * @returns {void}
 */
export function limparPremios() {
  premios = [];
  catalogo = [];
  atual = null;
  form.reset();
  $("[data-premio-lista]").replaceChildren();
  form.elements.produtos.replaceChildren();
  form.elements.opcao.replaceChildren();
  $("[data-premio-editor]").hidden = true;
  $("[data-premio-status]").textContent = "";
}
/** Lista variantes comuns aos produtos vinculados.
 * @param {string} [valor] Variante anterior.
 * @returns {void}
 */
function variantes(valor = "") {
  const ids = [...form.elements.produtos.selectedOptions].map((o) => o.value);
  const produtos = catalogo.filter((p) => ids.includes(p.id));
  const candidatos =
    produtos[0]?.optionGroups.filter((g) => g.replacesBasePrice).flatMap((g) => g.options) ?? [];
  const select = form.elements.opcao;
  select.replaceChildren(new Option("Sem variante substitutiva", ""));
  for (const o of candidatos.filter((o) =>
    produtos.every((p) =>
      p.optionGroups.some((g) => g.replacesBasePrice && g.options.some((v) => v.id === o.id)),
    ),
  ))
    select.add(new Option(o.name, o.id));
  if (valor && ![...select.options].some((o) => o.value === valor))
    select.add(new Option("Variante do vínculo anterior (fora do catálogo atual)", valor));
  select.value = valor;
}
/** Prepara o editor com a seleção atual.
 * @param {Object|null} p Registro selecionado.
 * @returns {void}
 */
function editar(p) {
  atual = p;
  form.elements.nome.value = p.name;
  form.elements.quantidade.value = p.quantity;
  form.elements.ativo.checked = p.ativo;
  const produtos = form.elements.produtos;
  produtos.replaceChildren();
  for (const item of catalogo.filter((x) => x.categoryId !== "promotions")) {
    const o = new Option(item.name, item.id);
    o.selected = p.productIds?.includes(item.id) ?? false;
    produtos.add(o);
  }
  for (const id of p.productIds ?? [])
    if (![...produtos.options].some((o) => o.value === id)) {
      const o = new Option(`${id} (fora do catálogo atual)`, id);
      o.selected = true;
      produtos.add(o);
    }
  variantes(p.optionId ?? "");
  $("[data-premio-editor]").hidden = false;
}
/** Atualiza a apresentação de prêmios e seus vínculos comerciais.
 * @param {Object[]} dados Resultado autorizado.
 * @param {Object[]} produtos Catálogo vigente.
 * @returns {void}
 */
export function preencherPremios(dados, produtos) {
  premios = dados;
  catalogo = produtos;
  atual = null;
  $("[data-premio-editor]").hidden = true;
  const lista = $("[data-premio-lista]");
  lista.replaceChildren();
  for (const p of premios) {
    const item = document.createElement("article"),
      h = document.createElement("h3"),
      t = document.createElement("p"),
      b = document.createElement("button");
    const custo = priceRewards([p], catalogo)[0];
    h.textContent = p.name;
    t.textContent = `${p.ativo ? "Ativo" : "Desativado"} — ${p.demoPrice ? "Vínculo comercial pendente" : custo.available ? `${custo.requiredPoints} pontos (calculados pelo preço atual)` : "Produto ou variante indisponível"}`;
    b.type = "button";
    b.textContent = "Editar prêmio";
    b.setAttribute("aria-label", `Editar prêmio: ${p.name}`);
    b.addEventListener("click", () => {
      editar(p);
      form.elements.nome.focus();
    });
    item.append(h, t, b);
    lista.append(item);
  }
  $("[data-premio-status]").textContent = `${premios.length} prêmio(s) cadastrado(s).`;
}
/** Vincula a revisão à confirmação administrativa.
 * @param {Function} preparar Abre a revisão da operação.
 * @returns {void}
 */
export function iniciarPremios(preparar) {
  form.elements.produtos.addEventListener("change", () => variantes());
  aoRevisar(form, $("[data-premio-status]"), () => {
    if (!atual) return;
    const op = {
      acao: "salvar_premio",
      id: atual.id,
      versao: atual.versao,
      ativo: form.elements.ativo.checked,
      nome: form.elements.nome.value.trim(),
      quantidade: Number(form.elements.quantidade.value),
      produtos: [...form.elements.produtos.selectedOptions].map((o) => o.value),
      opcao: form.elements.opcao.value,
    };
    validarPremio(op);
    const def = {
      id: op.id,
      name: op.nome,
      quantity: op.quantidade,
      productIds: op.produtos,
      ...(op.opcao ? { optionId: op.opcao } : {}),
    };
    const custo = priceRewards([def], catalogo)[0];
    preparar(
      op,
      `${op.nome}: ${op.quantidade} unidade(s). ${op.ativo ? "Ativar" : "Desativar"}. Produtos: ${op.produtos.map((id) => catalogo.find((p) => p.id === id)?.name ?? id).join(", ") || "Sem vínculo"}. Variante: ${form.elements.opcao.selectedOptions[0]?.textContent}. ${custo.available ? `Custo atual estimado: ${custo.requiredPoints} pontos; será recalculado no resgate.` : "Custo indisponível até corrigir o vínculo."} Saldos e resgates anteriores permanecem preservados.`,
    );
  });
}
