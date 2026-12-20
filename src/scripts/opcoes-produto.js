/** @file Controles de personalização dos produtos. */
import { dinheiro } from "./formatacao.js";
/**
 * @param {Object} product Produto atual.
 * @param {Record<string,string[]>} [selections] Opções por grupo.
 * @returns {HTMLFieldSetElement[]} Grupos de controles.
 */
export function criarGruposOpcoes(product, selections = {}) {
  return product.optionGroups.map((group) => {
    const fieldset = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = `${group.name}: de ${group.minSelections} a ${group.maxSelections} escolha(s)`;
    fieldset.append(legend);
    const options = group.maxSelections === 1 && group.minSelections === 0
      ? [...group.options, { id: "", name: "Não selecionar", price: 0, available: true }] : group.options;
    for (const option of options) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = group.maxSelections === 1 ? "radio" : "checkbox";
      input.name = group.id;
      input.value = option.id;
      input.checked = option.id ? Boolean(selections[group.id]?.includes(option.id)) : !selections[group.id]?.length;
      input.disabled = !option.available;
      input.required = input.type === "radio" && group.minSelections > 0;
      label.append(input, document.createTextNode(`${option.name}${option.price ? ` (${group.replacesBasePrice ? "" : "+ "}${dinheiro(option.price)})` : ""}${option.available ? "" : " - indisponível"}`));
      fieldset.append(label);
    }
    return fieldset;
  });
}

/**
 * Aplica exclusividade e limite máximo; a validação final continua em prepareItem.
 * @param {Object} product Produto atual.
 * @param {Element} container Contêiner dos controles.
 * @param {HTMLInputElement} input Campo da opção ou quantidade.
 * @returns {string} Aviso ou texto vazio.
 */
export function ajustarEscolha(product, container, input) {
  const group = product.optionGroups.find((entry) => entry.id === input.name);
  if (!group) return "";
  const controls = [...container.querySelectorAll("input")].filter((control) => control.name === group.id);
  if (input.checked) {
    const exclusive = group.options.find((option) => option.id === input.value)?.exclusive;
    for (const control of controls) {
      if (control !== input && (exclusive || group.options.find((option) => option.id === control.value)?.exclusive)) control.checked = false;
    }
  }
  if (controls.filter((control) => control.checked && control.value).length > group.maxSelections) {
    input.checked = false;
    return `Escolha até ${group.maxSelections} opções em ${group.name}.`;
  }
  return "";
}
