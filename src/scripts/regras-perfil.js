/** @file Campos editáveis da conta. */

const CAMPOS_EDITAVEIS = ["nome", "telefone", "ofertas"];
// Regras compartilhadas: a API repete a validação feita no formulário.
import { validarCadastro } from "./regras-cadastro.js";
/**
 * Reaproveita as regras de contato sem devolver campos protegidos.
 * @param {Object} [entrada] Alterações propostas.
 * @returns {Object} Campos editáveis normalizados e erros.
 */
export function validarPerfil(entrada = {}) {
  // E-mail e aceite não são editáveis. Os valores locais só satisfazem a validação do cadastro.
  const { dados, erros } = validarCadastro({
    ...entrada,
    email: "perfil@example.com",
    aceiteTermos: true,
  });
  if (typeof entrada.telefone !== "string") erros.telefone = "Informe seu WhatsApp com DDD.";
  if (typeof entrada.ofertas !== "boolean") erros.ofertas = "Confira a preferência por ofertas.";
  if (Object.keys(entrada).some((chave) => !CAMPOS_EDITAVEIS.includes(chave)))
    erros.formulario = "Envie somente os campos editáveis do perfil.";
  return { dados: { nome: dados.nome, telefone: dados.telefone, ofertas: dados.ofertas }, erros };
}
