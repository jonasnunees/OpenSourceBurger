import { destinoSeguro } from "./destinos-autenticacao.js";
// Estas regras não dependem da tela: o servidor repete a mesma validação.
export function validarCadastro(entrada = {}) {
  const nome = typeof entrada.nome === "string" ? entrada.nome.trim().replace(/\s+/g, " ") : "";
  const email = normalizarEmail(entrada.email);
  const telefoneOriginal = typeof entrada.telefone === "string" ? entrada.telefone.trim() : "";
  const telefone = telefoneOriginal.replace(/\D/g, "");
  const erros = {};
  if (nome.length < 1 || nome.length > 150 || /[\x00-\x1f]/.test(nome)) erros.nome = "Informe seu nome, com até 150 caracteres.";
  if (!emailValido(email)) erros.email = "Informe um e-mail válido.";
  if ((!/^[\d\s()+-]+$/.test(telefoneOriginal) || !/^\d{10,11}$/.test(telefone))) erros.telefone = "Informe um telefone com DDD e 10 ou 11 números para contato pelo WhatsApp.";
  if (entrada.aceiteTermos !== true) erros.aceiteTermos = "Leia e aceite os Termos de Uso para continuar.";
  if (entrada.ofertas !== undefined && typeof entrada.ofertas !== "boolean") erros.ofertas = "Confira a opção de receber ofertas.";
  return { dados: { nome, email, telefone: telefone || null, ofertas: entrada.ofertas === true }, erros };
}

export function normalizarEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function emailValido(email) {
  return typeof email === "string" && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validarSenha(senha, confirmacao) {
  if (typeof senha !== "string" || senha.length < 8 || senha.length > 128) return "Use uma senha de 8 a 128 caracteres.";
  if (!/\p{Lu}/u.test(senha) || !/\p{Ll}/u.test(senha) || !/[0-9]/.test(senha)) return "Inclua uma letra maiúscula, uma letra minúscula e um número. Símbolos são opcionais.";
  if (senha !== confirmacao) return "A confirmação da senha não confere.";
  return "";
}

// Somente destinos exatos podem ser usados; URLs externas e parâmetros são rejeitados.
export function destinoAposCadastro(destino) {
  return destinoSeguro(destino);
}
