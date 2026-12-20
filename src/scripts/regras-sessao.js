/** @file Credenciais de contas existentes. */
import { normalizarEmail, emailValido } from "./regras-cadastro.js";
import { MAX_SENHA } from "../config/limites-comerciais.js";

export { destinoSeguro } from "./destinos-autenticacao.js";

// Senhas antigas podem ter menos de 8 caracteres: a regra nova vale ao criar
// ou trocar senha. No login, conferir presença e tamanho sem modificar a senha.
/**
 * Mantém compatibilidade com senhas anteriores à política atual.
 * @param {Object} [entrada] Credenciais informadas.
 * @returns {Object} E-mail normalizado e erros.
 */
export function validarLogin(entrada = {}) {
  const email = normalizarEmail(entrada.email);
  const erros = {};
  if (!emailValido(email)) erros.email = "Informe um e-mail válido.";
  if (
    typeof entrada.senha !== "string" ||
    !entrada.senha.length ||
    entrada.senha.length > MAX_SENHA
  )
    erros.senha = `Informe sua senha, com até ${MAX_SENHA} caracteres.`;
  return { email, erros };
}
