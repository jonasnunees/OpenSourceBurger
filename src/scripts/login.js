import { mountNavigation } from "../components/navegacao.js";
import { destinoSeguro, validarLogin } from "./regras-sessao.js";
import { observarSessao, verificarSessao, solicitarAuth, encerrarSessao } from "./sessao.js";

mountNavigation(document.querySelector("[data-navigation]"));
const formulario = document.querySelector(".login-form");
const senha = document.querySelector("#senha");
const mostrar = document.querySelector(".login-show-password");
const aviso = document.querySelector("#aviso-login");
const erro = document.querySelector("[data-login-erro]");
const tentar = document.querySelector("[data-login-tentar]");
const painel = document.querySelector("[data-login-sessao]");
const sair = document.querySelector("[data-login-sair]");
const destino = destinoSeguro(new URLSearchParams(location.search).get("destino"));
let ocupado = false;
let pronto = false;
let versao = 0;
formulario.noValidate = true;
document.querySelector('[href="cadastro.html"]').href = `cadastro.html?destino=${encodeURIComponent(destino)}`;
document.querySelector("[data-login-confirmar]").href = `confirmar-email.html?destino=${encodeURIComponent(destino)}`;
document.querySelector("[data-login-continuar]").href = destino;

function bloquear() {
  formulario.querySelectorAll("input, button").forEach((controle) => { controle.disabled = ocupado || !pronto; });
  tentar.disabled = ocupado;
  sair.disabled = ocupado;
  formulario.setAttribute("aria-busy", String(ocupado));
  document.querySelector("[data-login-processando]").hidden = !ocupado;
}
function limparSenha() {
  senha.value = "";
  senha.type = "password";
  mostrar.setAttribute("aria-label", "Mostrar senha");
  mostrar.setAttribute("aria-pressed", "false");
}
function limparErros() {
  erro.hidden = true;
  formulario.querySelectorAll("[aria-invalid]").forEach((campo) => campo.removeAttribute("aria-invalid"));
  for (const nome of ["email", "senha"]) document.querySelector(`[data-login-erro-${nome}]`).hidden = true;
}
function mostrarErro(falha) {
  erro.textContent = falha.message;
  erro.hidden = false;
  for (const [nome, texto] of Object.entries(falha.campos || {})) {
    if (!["email", "senha"].includes(nome)) continue;
    formulario.elements[nome].setAttribute("aria-invalid", "true");
    const mensagem = document.querySelector(`[data-login-erro-${nome}]`);
    mensagem.textContent = texto;
    mensagem.hidden = false;
  }
  if (falha.confirmacaoPendente) {
    painel.hidden = false;
    document.querySelector("[data-login-sessao-mensagem]").textContent = "O e-mail precisa de confirmação. Informe seu e-mail na tela de confirmação e solicite um código.";
    document.querySelector("[data-login-confirmar]").hidden = false;
    document.querySelector("[data-login-continuar]").hidden = true;
  }
  erro.focus();
}

observarSessao((estado) => {
  pronto = ["visitante", "pendente"].includes(estado.tipo);
  aviso.textContent = { verificando: "Verificando sua sessão…", visitante: "Entre com seu e-mail e senha.", pendente: "Confirme seu e-mail antes de acessar sua conta.", erro: estado.mensagem, autenticado: "Sessão reconhecida. Retornando à página solicitada…" }[estado.tipo];
  tentar.hidden = estado.tipo !== "erro";
  painel.hidden = estado.tipo !== "pendente";
  document.querySelector("[data-login-confirmar]").hidden = estado.tipo !== "pendente";
  document.querySelector("[data-login-continuar]").hidden = estado.tipo !== "autenticado";
  document.querySelector("[data-login-sessao-mensagem]").textContent = estado.tipo === "pendente" ? "Sua conta precisa de confirmação de e-mail." : "";
  bloquear();
  if (estado.tipo === "autenticado" && !ocupado) location.replace(destino);
});

// Bloqueia duplicidade antes de iniciar qualquer chamada; Enter e clique usam
// o mesmo caminho. A senha não é modificada, persistida ou repetida automaticamente.
formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (ocupado || !pronto) return;
  limparErros();
  const dados = { email: formulario.elements.email.value, senha: senha.value, destino };
  const validacao = validarLogin(dados);
  if (Object.keys(validacao.erros).length) { mostrarErro({ message: "Confira os campos indicados.", campos: validacao.erros }); return; }
  ocupado = true;
  const atual = ++versao;
  bloquear();
  try {
    const resultado = await solicitarAuth("entrar", dados);
    if (atual !== versao) return;
    if (resultado.autenticado !== true) throw new Error("O servidor não confirmou a entrada. Tente novamente.");
    location.replace(destinoSeguro(resultado.destino));
  } catch (falha) {
    if (atual === versao) mostrarErro(falha);
  } finally {
    dados.senha = "";
    if (atual === versao) { ocupado = false; limparSenha(); bloquear(); }
  }
});
formulario.addEventListener("input", limparErros);
mostrar.addEventListener("click", () => {
  const visivel = senha.type === "password";
  senha.type = visivel ? "text" : "password";
  mostrar.setAttribute("aria-label", visivel ? "Ocultar senha" : "Mostrar senha");
  mostrar.setAttribute("aria-pressed", String(visivel));
});
tentar.addEventListener("click", () => void verificarSessao());
sair.addEventListener("click", async () => {
  if (ocupado) return;
  ocupado = true;
  bloquear();
  try { await encerrarSessao(); }
  catch (falha) { mostrarErro(falha); }
  finally { ocupado = false; bloquear(); }
});
window.addEventListener("pagehide", () => {
  versao++;
  ocupado = false;
  pronto = false;
  formulario.reset();
  limparSenha();
  limparErros();
  painel.hidden = true;
  bloquear();
});
