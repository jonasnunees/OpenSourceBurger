// Coordena a prévia do login; não autentica, armazena ou envia os dados preenchidos.
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"), {
  destinations: {
    "Programa de Fidelidade": "programa-fidelidade.html",
    "Localização": "localizacao.html",
    "Área de Entrega": "area-de-entrega.html",
    "Termos de Uso": "termos-de-uso.html",
    "Política de Privacidade": "politica-de-privacidade.html",
  },
});

const form = document.querySelector(".login-form");
const password = document.querySelector("#senha");
const showPassword = document.querySelector(".login-show-password");
const notice = document.querySelector("#aviso-login");

// Impede o envio antes de habilitar os controles. O botão apenas explica o estado da prévia.
// Sem JavaScript, os controles permanecem desativados conforme o HTML original.
form.addEventListener("submit", (event) => {
  event.preventDefault();
  notice.textContent = "O acesso à conta ainda não está disponível. Esta tela é apenas uma demonstração.";
  notice.focus();
});
form.noValidate = true;

// Mantém o foco no botão e informa se a senha está visível para leitores de tela.
showPassword.addEventListener("click", () => {
  const visible = password.type === "password";
  password.type = visible ? "text" : "password";
  showPassword.textContent = visible ? "Ocultar senha" : "Mostrar senha";
  showPassword.setAttribute("aria-pressed", String(visible));
});

// Habilita somente a interação local, depois de conectar a proteção contra envio.
form.querySelectorAll("input, button").forEach((control) => {
  control.disabled = false;
});

// Ao sair da página ou voltar pelo histórico, remove os dados de demonstração e oculta a senha.
function resetPreview() {
  form.reset();
  password.type = "password";
  showPassword.textContent = "Mostrar senha";
  showPassword.setAttribute("aria-pressed", "false");
}
window.addEventListener("pagehide", resetPreview);
window.addEventListener("pageshow", resetPreview);
