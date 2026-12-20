/** @file Gestão de áreas e taxas de entrega. */
import { aoRevisar } from "./interface-administrativa.js";
import { validarArea, taxaEmCentavos, normalizarEntrega } from "./regras-entrega.js";
import { dinheiro } from "./mensagem-pedido.js";
const form = document.querySelector("[data-entrega-form]"),
  lista = document.querySelector("[data-entrega-lista]"),
  aviso = document.querySelector("[data-entrega-status]");
let areas = [],
  selecionada = null;
/** Descarta os dados da visita anterior.
 * @returns {void}
 */
export function limparEntrega() {
  areas = [];
  selecionada = null;
  form.reset();
  lista.replaceChildren();
  aviso.textContent = "";
  document.querySelector("[data-entrega-busca]").value = "";
  document.querySelector("[data-entrega-editor]").textContent = "Cadastrar bairro";
}
/** Prepara o editor com a seleção atual.
 * @param {Object|null} area Bairro selecionado.
 * @returns {void}
 */
function editar(area) {
  selecionada = area;
  for (const k of ["bairro", "cidade", "uf"]) form.elements[k].value = area?.[k] ?? "";
  form.elements.taxa.value = area ? (area.taxa / 100).toFixed(2).replace(".", ",") : "";
  form.elements.disponivel.checked = area?.disponivel ?? true;
  document.querySelector("[data-entrega-editor]").textContent = area
    ? `Editar ${area.bairro}`
    : "Cadastrar bairro";
  form.elements.bairro.focus();
}
/** Aplica a busca à lista autorizada.
 * @returns {void}
 */
function renderizar() {
  lista.replaceChildren();
  const busca = normalizarEntrega(document.querySelector("[data-entrega-busca]").value);
  const filtradas = areas.filter((a) =>
    normalizarEntrega(`${a.bairro} ${a.cidade} ${a.uf}`).includes(busca),
  );
  for (const area of filtradas) {
    const item = document.createElement("article"),
      titulo = document.createElement("h3"),
      resumo = document.createElement("p"),
      botao = document.createElement("button");
    titulo.textContent = `${area.bairro} — ${area.cidade}/${area.uf}`;
    resumo.textContent = `${dinheiro(area.taxa)} — ${area.disponivel ? "Entrega disponível" : "Entrega suspensa"}`;
    botao.type = "button";
    botao.textContent = "Editar área";
    botao.setAttribute("aria-label", `Editar área: ${titulo.textContent}`);
    botao.addEventListener("click", () => editar(area));
    item.append(titulo, resumo, botao);
    lista.append(item);
  }
  aviso.textContent = `${filtradas.length} de ${areas.length} área(s) encontrada(s).`;
}
/** Atualiza a apresentação de áreas e taxas de entrega.
 * @param {Object[]} dados Resultado autorizado.
 * @returns {void}
 */
export function preencherEntrega(dados) {
  areas = dados;
  areas.forEach(validarArea);
  renderizar();
  selecionada = null;
  form.reset();
  form.elements.disponivel.checked = true;
  document.querySelector("[data-entrega-editor]").textContent = "Cadastrar bairro";
}
/** Vincula a revisão à confirmação administrativa.
 * @param {Function} preparar Abre a revisão da operação.
 * @returns {void}
 */
export function iniciarEntrega(preparar) {
  document.querySelector("[data-entrega-busca]").addEventListener("input", renderizar);
  document.querySelector("[data-entrega-nova]").addEventListener("click", () => editar(null));
  aoRevisar(form, aviso, () => {
    const op = {
      acao: "salvar_area",
      id: selecionada?.id ?? "",
      versao: selecionada?.versao ?? null,
      bairro: form.elements.bairro.value.trim(),
      cidade: form.elements.cidade.value.trim(),
      uf: form.elements.uf.value.trim().toUpperCase(),
      taxa: taxaEmCentavos(form.elements.taxa.value),
      disponivel: form.elements.disponivel.checked,
    };
    validarArea(op);
    preparar(
      op,
      `${selecionada ? "Alterar" : "Cadastrar"} ${op.bairro}, ${op.cidade}/${op.uf}. Taxa: ${selecionada ? `${dinheiro(selecionada.taxa)} → ` : ""}${dinheiro(op.taxa)}. ${op.disponivel ? "Entrega disponível" : "Entrega suspensa"}. Pedidos registrados mantêm as condições anteriores.`,
    );
  });
}
