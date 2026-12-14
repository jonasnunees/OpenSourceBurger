import { normalizarEmail, emailValido } from "./regras-cadastro.js";

export { destinoSeguro } from "./destinos-autenticacao.js";

// Senhas antigas podem ter menos de 12 caracteres: a regra nova vale ao criar
// ou trocar senha. No login, conferir presença e tamanho sem modificar a senha.
export function validarLogin(entrada = {}) {
  const email = normalizarEmail(entrada.email);
  const erros = {};
  if (!emailValido(email)) erros.email = "Informe um e-mail válido.";
  if (typeof entrada.senha !== "string" || !entrada.senha.length || entrada.senha.length > 128) erros.senha = "Informe sua senha, com até 128 caracteres.";
  return { email, erros };
}
