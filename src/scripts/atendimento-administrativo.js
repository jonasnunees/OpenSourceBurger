/** @file Gestão de agenda semanal e pausa de pedidos. */
import { aoRevisar } from "./interface-administrativa.js";
import { diasAtendimento, validarAtendimento } from "./regras-atendimento.js";
const form = document.querySelector("[data-atendimento-form]");
let atual = null;
/** Descarta os dados da visita anterior.
 * @returns {void}
 */
export function limparAtendimento() {
  atual = null;
  form.reset();
  form.querySelector("[data-atendimento-dias]").replaceChildren();
  document.querySelector("[data-atendimento-status]").textContent = "";
}
/** Atualiza a apresentação de agenda semanal e pausa de pedidos.
 * @param {Object} dados Resultado autorizado.
 * @returns {void}
 */
export function preencherAtendimento(dados) {
  validarAtendimento(dados);
  atual = dados;
  form.elements.aceitando.checked = dados.aceitando;
  const lista = form.querySelector("[data-atendimento-dias]");
  lista.replaceChildren();
  for (const dia of dados.horarios) {
    const grupo = document.createElement("fieldset"),
      titulo = document.createElement("legend");
    titulo.textContent = diasAtendimento[dia.dia];
    grupo.append(titulo);
    for (const [nome, texto, tipo, valor] of [
      ["ativo", "Atender neste dia", "checkbox", dia.ativo],
      ["abre", "Abertura", "time", dia.abre],
      ["fecha", "Fechamento", "time", dia.fecha],
    ]) {
      const label = document.createElement("label"),
        input = document.createElement("input");
      label.textContent = texto;
      input.type = tipo;
      input.name = `${nome}-${dia.dia}`;
      if (tipo === "checkbox") input.checked = valor;
      else {
        input.value = valor ?? "";
        input.step = "60";
      }
      label.append(input);
      grupo.append(label);
    }
    /** Dias fechados dispensam os dois horários.
     * @returns {void}
     */
    const ajustar = () => {
      for (const nome of ["abre", "fecha"]) {
        const input = form.elements[`${nome}-${dia.dia}`];
        input.disabled = !form.elements[`ativo-${dia.dia}`].checked;
        input.required = !input.disabled;
      }
    };
    lista.append(grupo);
    // Os campos passam a integrar form.elements depois de anexados ao formulário.
    form.elements[`ativo-${dia.dia}`].addEventListener("change", ajustar);
    ajustar();
  }
  document.querySelector("[data-atendimento-status]").textContent = dados.aceitando
    ? "Novos pedidos habilitados dentro dos horários abaixo."
    : "Novos pedidos pausados. A agenda semanal está preservada.";
}
/** Vincula a revisão à confirmação administrativa.
 * @param {Function} preparar Abre a revisão da operação.
 * @returns {void}
 */
export function iniciarAtendimento(preparar) {
  aoRevisar(form, document.querySelector("[data-atendimento-status]"), () => {
    if (!atual) return;
    const operacao = {
      acao: "salvar_atendimento",
      versao: atual.versao,
      aceitando: form.elements.aceitando.checked,
      horarios: atual.horarios.map((d) => {
        const ativo = form.elements[`ativo-${d.dia}`].checked;
        return {
          dia: d.dia,
          ativo,
          abre: ativo ? form.elements[`abre-${d.dia}`].value : null,
          fecha: ativo ? form.elements[`fecha-${d.dia}`].value : null,
        };
      }),
    };

    validarAtendimento(operacao);
    document.querySelector("[data-atendimento-status]").textContent =
      "Revise a agenda e confirme a alteração.";
    preparar(
      operacao,
      `${operacao.aceitando ? "Habilitar novos pedidos dentro da agenda" : "Pausar novos pedidos"}. ${operacao.horarios.map((d) => `${diasAtendimento[d.dia]}: ${d.ativo ? `${d.abre} às ${d.fecha}` : "fechado"}`).join("; ")}. Horário de Brasília. Pedidos registrados permanecem em andamento.`,
    );
  });
}
