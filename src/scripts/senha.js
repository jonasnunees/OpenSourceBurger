// Retira o segredo da URL antes de montar componentes ou iniciar consultas.
import { mountNavigation } from "../components/navegacao.js";
import { validarSenha, normalizarEmail, emailValido } from "./regras-cadastro.js";
const parametros = new URLSearchParams(location.search);
let token = parametros.getAll("token").length === 1 ? parametros.get("token") : "";
const erroLink = parametros.has("error");
if (location.search || location.hash) history.replaceState(null, "", location.pathname);
mountNavigation(document.querySelector("[data-navigation]"));
const recuperar = document.querySelector("#aviso-recuperacao")?.closest("form");
const secao = document.querySelector("[data-link-valido]");
const invalido = document.querySelector("[data-link-invalido]");
const formulario = recuperar || secao?.querySelector("form");
let ocupado = false;
let geracao = 0;
const controles = (bloquear) => formulario.querySelectorAll("input, button").forEach(c => { c.disabled = bloquear; });
const mostrarInvalido = () => { secao.hidden = true; invalido.hidden = false; controles(true); };

if (recuperar) {
  document.querySelector("#aviso-recuperacao").textContent = "Informe seu e-mail. A resposta preserva a privacidade das contas.";
  // Ao corrigir o endereço, retirar o resultado anterior para não associá-lo
  // ao novo texto. O próximo envio terá sua própria confirmação.
  recuperar.elements.email.addEventListener("input", () => {
    const mensagem = recuperar.querySelector("[data-recuperacao-concluida]");
    mensagem.hidden = true;
    mensagem.textContent = "";
  });
  controles(false);
} else if (secao) {
  // A presença do token permite preencher o formulário, mas não prova validade.
  // A operação oficial de redefinição confere validade, expiração e uso único.
  const candidato = !erroLink && /^[A-Za-z0-9_-]{1,512}$/.test(token || "");
  secao.hidden = !candidato;
  invalido.hidden = candidato;
  controles(!candidato);
  document.querySelector("#aviso-redefinicao").textContent = "O serviço verificará o link ao salvar a nova senha.";
}

formulario?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (ocupado) return;
  const falha = formulario.querySelector("[data-senha-erro]");
  const espera = formulario.querySelector("[data-senha-processando]");
  const sucesso = formulario.querySelector("[data-recuperacao-concluida]");
  falha.hidden = true;
  if (sucesso) sucesso.hidden = true;
  let dados;
  if (recuperar) {
    const email = normalizarEmail(formulario.elements.email.value);
    if (!emailValido(email)) { falha.textContent = "Informe um e-mail válido."; falha.hidden = false; falha.focus(); return; }
    dados = { email };
  } else {
    const senha = document.querySelector("#nova-senha").value;
    const confirmacaoSenha = document.querySelector("#confirmar-senha").value;
    const erro = validarSenha(senha, confirmacaoSenha);
    if (erro) { falha.textContent = erro; falha.hidden = false; falha.focus(); return; }
    dados = { senha, confirmacaoSenha, token };
  }
  ocupado = true;
  const atual = geracao;
  controles(true);
  formulario.setAttribute("aria-busy", "true");
  espera.hidden = false;
  let concluido = false;
  try {
    const resposta = await fetch("/api/auth/" + (recuperar ? "recuperar-senha" : "redefinir-senha"), {
      method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json", "X-OSB-Request": "1" },
      body: JSON.stringify(dados), signal: AbortSignal.timeout(20000),
    });
    const resultado = await resposta.json();
    if (geracao !== atual) return;
    if (!resposta.ok) {
      if (!recuperar && resultado.campos?.token) { token = ""; mostrarInvalido(); concluido = true; return; }
      throw new Error(resultado.mensagem || "Não foi possível concluir. Tente novamente.");
    }
    if (recuperar) {
      // Mostrar exatamente o endereço normalizado enviado, como texto simples.
      // Manter o campo preenchido facilita perceber e corrigir uma letra errada.
      formulario.elements.email.value = dados.email;
      sucesso.textContent = `Solicitação recebida para ${dados.email}. Confira se digitou corretamente. Se houver uma conta com esse endereço, você receberá o link para redefinir a senha. Confira também o spam.`;
      sucesso.hidden = false;
      sucesso.focus();
    } else {
      formulario.reset();
      token = "";
      concluido = true;
      secao.hidden = true;
      const final = document.querySelector("[data-senha-concluida]");
      final.hidden = false;
      final.querySelector("h2").focus();
      // Somente um aviso sem dados pessoais; outras abas consultam a sessão real.
      try {
        const canal = typeof BroadcastChannel === "function" ? new BroadcastChannel("osb-sessao") : null;
        canal?.postMessage("revalidar");
        canal?.close();
      } catch { /* As outras abas também revalidam por foco e prazo. */ }
    }
  } catch (erro) {
    if (geracao !== atual) return;
    falha.textContent = erro.name === "TimeoutError" || erro.name === "TypeError" ? "Não foi possível confirmar a solicitação. Confira seu e-mail ou tente novamente; para redefinição, solicite outro link se necessário." : erro.message;
    falha.hidden = false;
    falha.focus();
  } finally {
    // Não persistir credenciais nem repetir automaticamente uma operação incerta.
    dados = null;
    if (geracao === atual) {
      ocupado = false;
      espera.hidden = true;
      formulario.removeAttribute("aria-busy");
      controles(concluido);
    }
  }
});

document.querySelector(".senha-mostrar")?.addEventListener("click", (event) => {
  const mostrar = event.currentTarget.getAttribute("aria-pressed") !== "true";
  secao.querySelectorAll("input").forEach(c => { c.type = mostrar ? "text" : "password"; });
  event.currentTarget.setAttribute("aria-pressed", String(mostrar));
  event.currentTarget.textContent = mostrar ? "Ocultar senhas" : "Mostrar senhas";
});

// O token fica apenas na memória desta página e é descartado ao navegar.
window.addEventListener("pagehide", () => {
  geracao++;
  token = "";
  formulario?.reset();
  const mensagem = recuperar?.querySelector("[data-recuperacao-concluida]");
  if (mensagem) { mensagem.hidden = true; mensagem.textContent = ""; }
  if (secao) mostrarInvalido();
});
window.addEventListener("pageshow", (evento) => {
  if (!evento.persisted) return;
  ocupado = false;
  formulario?.removeAttribute("aria-busy");
  formulario?.querySelectorAll("[data-senha-processando], [data-senha-erro], [data-recuperacao-concluida]").forEach(e => { e.hidden = true; });
  if (recuperar) controles(false);
  else if (secao) mostrarInvalido();
});
