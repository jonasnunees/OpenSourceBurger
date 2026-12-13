// Compartilha o menu e a prévia das telas de senha, sem enviar ou armazenar dados.
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"));

const recoveryForm = document.querySelector("form[aria-describedby='aviso-recuperacao']");
const recoveryNotice = document.querySelector("#aviso-recuperacao");
const resetSection = document.querySelector("[data-link-valido]");
const invalidSection = document.querySelector("[data-link-invalido]");

// Instala o bloqueio antes de habilitar a prévia. O botão explica a indisponibilidade,
// sem consultar se o e-mail existe e sem anunciar que uma mensagem foi enviada.
if (recoveryForm) {
  recoveryForm.addEventListener("submit", (event) => {
    event.preventDefault();
    recoveryNotice.textContent = "Nenhum e-mail foi enviado. A recuperação de senha ainda não está disponível nesta prévia.";
    recoveryNotice.focus();
  });
  // A prévia não precisa validar dados reais: qualquer tentativa mostra o aviso acima.
  recoveryForm.noValidate = true;
  recoveryForm.querySelectorAll("input, button").forEach((control) => {
    control.disabled = false;
  });
}

// Um parâmetro ou fragmento na URL não comprova a validade de um link.
// Até existir validação pelo servidor, nunca liberar a criação de uma nova senha.
if (resetSection) {
  resetSection.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
  });
}

// Limpa campos ao sair e ao retornar pelo histórico, inclusive pelo cache do navegador.
// Não lê, registra nem persiste e-mails, senhas ou possíveis tokens da URL.
function resetPreview() {
  if (recoveryForm) {
    recoveryForm.reset();
    recoveryNotice.textContent = "Esta tela é uma prévia. Não use dados reais: o envio do link de recuperação ainda não está disponível.";
  }

  if (resetSection) {
    resetSection.hidden = true;
    invalidSection.hidden = false;
    const form = resetSection.querySelector("form");
    form.reset();
    form.querySelectorAll("input, button").forEach((control) => {
      control.disabled = true;
    });
    form.querySelectorAll("input[type='text'], input[type='password']").forEach((input) => {
      input.type = "password";
    });
  }
}

resetPreview();
window.addEventListener("pagehide", resetPreview);
window.addEventListener("pageshow", resetPreview);
