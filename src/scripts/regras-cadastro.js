/** @file Validação de cadastro, credenciais e destino. */
import { destinoSeguro } from "./destinos-autenticacao.js";
import { MIN_SENHA, MAX_SENHA, TELEFONE_COM_DDD } from "../config/limites-comerciais.js";

const MAX_NOME_CADASTRO = 150;
const MAX_EMAIL = 254;
// Estas regras não dependem da tela: o servidor repete a mesma validação.
/**
 * Aceita primeiro nome e normaliza o contato antes da gravação.
 * @param {Object} [entrada] Campos enviados.
 * @returns {Object} Dados normalizados e erros por campo.
 */
export function validarCadastro(entrada = {}) {
  const nome = typeof entrada.nome === "string" ? entrada.nome.trim().replace(/\s+/g, " ") : "";
  const email = normalizarEmail(entrada.email);
  const telefoneOriginal = typeof entrada.telefone === "string" ? entrada.telefone.trim() : "";
  const telefone = telefoneOriginal.replace(/\D/g, "");
  const erros = {};
  if (nome.length < 1 || nome.length > MAX_NOME_CADASTRO || /[\x00-\x1f]/.test(nome))
    erros.nome = `Informe seu nome, com até ${MAX_NOME_CADASTRO} caracteres.`;
  if (!emailValido(email)) erros.email = "Informe um e-mail válido.";
  if (!/^[\d\s()+-]+$/.test(telefoneOriginal) || !TELEFONE_COM_DDD.test(telefone))
    erros.telefone = "Informe um telefone com DDD e 10 ou 11 números para contato pelo WhatsApp.";
  if (entrada.aceiteTermos !== true)
    erros.aceiteTermos = "Leia e aceite os Termos de Uso para continuar.";
  if (entrada.ofertas !== undefined && typeof entrada.ofertas !== "boolean")
    erros.ofertas = "Confira a opção de receber ofertas.";
  return {
    dados: { nome, email, telefone: telefone || null, ofertas: entrada.ofertas === true },
    erros,
  };
}

/**
 * Remove espaços externos e uniformiza a caixa.
 * @param {unknown} email Endereço informado.
 * @returns {string} E-mail normalizado ou vazio.
 */
export function normalizarEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

/**
 * Verifica o formato sem alterar a entrada.
 * @param {unknown} email Endereço recebido.
 * @returns {boolean} Indica formato e tamanho aceitos.
 */
export function emailValido(email) {
  return (
    typeof email === "string" &&
    email.length <= MAX_EMAIL &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

/**
 * Exige ambas as caixas e um algarismo, com símbolos opcionais.
 * @param {unknown} senha Nova senha.
 * @param {unknown} confirmacao Repetição digitada.
 * @returns {string} Primeiro erro ou texto vazio.
 */
export function validarSenha(senha, confirmacao) {
  if (typeof senha !== "string" || senha.length < MIN_SENHA || senha.length > MAX_SENHA)
    return `Use uma senha de ${MIN_SENHA} a ${MAX_SENHA} caracteres.`;
  if (!/\p{Lu}/u.test(senha) || !/\p{Ll}/u.test(senha) || !/[0-9]/.test(senha))
    return "Inclua uma letra maiúscula, uma letra minúscula e um número. Símbolos são opcionais.";
  if (senha !== confirmacao) return "A confirmação da senha não confere.";
  return "";
}

// Somente destinos exatos podem ser usados; URLs externas e parâmetros são rejeitados.
/**
 * Restringe a navegação a páginas autorizadas.
 * @param {string} destino Caminho solicitado.
 * @returns {string} Destino seguro.
 */
export function destinoAposCadastro(destino) {
  return destinoSeguro(destino);
}
