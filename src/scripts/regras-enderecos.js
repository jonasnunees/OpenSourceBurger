/** @file Campos e validação dos endereços da conta. */
import { MAX_LOCALIDADE, UFS } from "../config/limites-comerciais.js";

const CAMPOS_OPCIONAIS = ["complemento", "referencia"];
// A mesma validação é usada no navegador e no servidor.
export const camposEndereco = {
  destinatario: ["recipient", 150],
  cep: ["postalCode", 8],
  rua: ["street", 200],
  numero: ["number", 20],
  complemento: ["complement", 200],
  bairro: ["neighborhood", MAX_LOCALIDADE],
  cidade: ["city", MAX_LOCALIDADE],
  uf: ["state", 2],
  referencia: ["reference", 200],
};
/**
 * Aceita UUID de endereço independentemente da caixa.
 * @param {unknown} id Identificador recebido.
 * @returns {boolean} Indica formato válido.
 */
export const idEnderecoValido = (id) =>
  typeof id === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
/**
 * Compara somente os campos postais, tratando ausência como vazio.
 * @param {Object} atual Endereço existente.
 * @param {Object} novo Endereço proposto.
 * @returns {boolean} Indica igualdade dos campos.
 */
export const mesmoEndereco = (atual, novo) =>
  Object.values(camposEndereco).every(
    ([chave]) => (atual?.[chave] ?? "") === (novo?.[chave] ?? ""),
  );
/**
 * Normaliza os campos e valida CEP, UF e propriedade padrão.
 * @param {Object} entrada Formulário recebido.
 * @returns {Object} Dados convertidos e erros por campo.
 */
export function validarEndereco(entrada) {
  const dados = {},
    erros = {};
  for (const [campo, [chave, max]] of Object.entries(camposEndereco)) {
    const valor = typeof entrada[campo] === "string" ? entrada[campo].trim() : "";
    dados[chave] = campo === "uf" ? valor.toUpperCase() : valor;
    if ((!valor && !CAMPOS_OPCIONAIS.includes(campo)) || valor.length > max)
      erros[campo] = "Confira este campo.";
  }
  if (!/^\d{8}$/.test(dados.postalCode)) erros.cep = "Informe os 8 números do CEP.";
  if (!UFS.includes(dados.state)) erros.uf = "Informe uma UF válida.";
  if (
    typeof entrada.padrao !== "boolean" ||
    Object.keys(entrada).some((k) => ![...Object.keys(camposEndereco), "id", "padrao"].includes(k))
  )
    erros.formulario = "Dados inválidos.";
  if (entrada.id !== undefined && !idEnderecoValido(entrada.id))
    erros.formulario = "Endereço inválido.";
  return { dados, erros };
}
