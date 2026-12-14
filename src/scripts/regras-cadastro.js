// Estas regras não dependem da tela: o servidor repete a mesma validação.
export function validarCadastro(entrada = {}) {
  const nome = typeof entrada.nome === "string" ? entrada.nome.trim().replace(/\s+/g, " ") : "";
  const email = normalizarEmail(entrada.email);
  const telefoneOriginal = typeof entrada.telefone === "string" ? entrada.telefone.trim() : "";
  const telefone = telefoneOriginal.replace(/\D/g, "");
  const erros = {};
  if (nome.length < 3 || nome.length > 150 || !nome.includes(" ") || /[\x00-\x1f]/.test(nome)) erros.nome = "Informe nome e sobrenome, com até 150 caracteres.";
  if (!emailValido(email)) erros.email = "Informe um e-mail válido.";
  if (telefoneOriginal && (!/^[\d\s()+-]+$/.test(telefoneOriginal) || !/^\d{10,11}$/.test(telefone))) erros.telefone = "Informe um telefone com DDD e 10 ou 11 números.";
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
  if (typeof senha !== "string" || senha.length < 12 || senha.length > 128) return "Use uma senha de 12 a 128 caracteres.";
  if (senha !== confirmacao) return "A confirmação da senha não confere.";
  return "";
}

// Somente destinos exatos podem ser usados; URLs externas e parâmetros são rejeitados.
export function destinoAposCadastro(destino) {
  const permitidos = ["/pages/minha-conta.html", "/pages/carrinho.html", "/pages/meus-pedidos.html", "/pages/meus-cupons.html", "/pages/programa-fidelidade.html"];
  return permitidos.includes(destino) ? destino : "/pages/minha-conta.html";
}
