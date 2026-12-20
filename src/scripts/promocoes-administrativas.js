/** @file Gestão de ofertas e modalidades. */
import { $, aoRevisar } from "./interface-administrativa.js";
import { validarPromocao, condicaoPromocao } from "./regras-promocoes.js";
import { precoEmCentavos } from "./regras-administracao.js";
import { dinheiro } from "./mensagem-pedido.js";
const form = $("[data-promocao-form]");
let ofertas = [],
  atual = null;
/** Descarta os dados da visita anterior.
 * @returns {void}
 */
export function limparPromocoes() {
  ofertas = [];
  atual = null;
  form.reset();
  $("[data-promocao-lista]").replaceChildren();
  $("[data-promocao-status]").textContent = "";
  $("[data-promocao-editor]").hidden = true;
}
/** Prepara o editor com a seleção atual.
 * @param {Object|null} p Registro selecionado.
 * @returns {void}
 */
function editar(p) {
  atual = p;
  for (const k of ["titulo", "descricao", "imagem"]) form.elements[k].value = p[k];
  form.elements.preco.value = (p.preco / 100).toFixed(2).replace(".", ",");
  form.elements.disponivel.checked = p.disponivel;
  for (const m of ["entrega", "retirada"]) form.elements[m].checked = p.modalidades.includes(m);
  $("[data-promocao-editor]").hidden = false;
}
/** Atualiza a apresentação de ofertas e modalidades.
 * @param {Object[]} dados Resultado autorizado.
 * @returns {void}
 */
export function preencherPromocoes(dados) {
  ofertas = dados;
  atual = null;
  $("[data-promocao-editor]").hidden = true;
  const lista = $("[data-promocao-lista]");
  lista.replaceChildren();
  for (const p of ofertas) {
    const artigo = document.createElement("article"),
      h = document.createElement("h3"),
      texto = document.createElement("p"),
      b = document.createElement("button");
    h.textContent = p.titulo;
    texto.textContent = `${dinheiro(p.preco)} — ${condicaoPromocao(p.modalidades)} — ${p.disponivel ? "Disponível" : "Pausada"}`;
    b.type = "button";
    b.textContent = "Editar promoção";
    b.setAttribute("aria-label", `Editar promoção: ${p.titulo}`);
    b.addEventListener("click", () => {
      editar(p);
      form.elements.titulo.focus();
    });
    artigo.append(h, texto, b);
    lista.append(artigo);
  }
  $("[data-promocao-status]").textContent = ofertas.length
    ? `${ofertas.length} promoções cadastradas.`
    : "Nenhuma promoção cadastrada.";
}
/** Vincula a revisão à confirmação administrativa.
 * @param {Function} preparar Abre a revisão da operação.
 * @returns {void}
 */
export function iniciarPromocoes(preparar) {
  aoRevisar(form, $("[data-promocao-status]"), () => {
    if (!atual) return;
    const op = {
      acao: "salvar_promocao",
      id: atual.id,
      versao: atual.versao,
      titulo: form.elements.titulo.value.trim(),
      descricao: form.elements.descricao.value.trim(),
      imagem: form.elements.imagem.value.trim(),
      preco: precoEmCentavos(form.elements.preco.value),
      disponivel: form.elements.disponivel.checked,
      modalidades: ["entrega", "retirada"].filter((m) => form.elements[m].checked),
    };
    validarPromocao(op);
    preparar(
      op,
      `${op.titulo}. Preço: ${dinheiro(atual.preco)} → ${dinheiro(op.preco)}. ${condicaoPromocao(op.modalidades)}. ${op.disponivel ? "Disponibilizar" : "Pausar"}. Descrição: ${op.descricao || "Sem descrição"}. Imagem: ${op.imagem || "Sem imagem"}. Pedidos anteriores permanecem preservados.`,
    );
  });
}
