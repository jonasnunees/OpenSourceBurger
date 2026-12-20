/** @file Visibilidade independente das senhas em formulários e diálogos. */

/**
 * @param {HTMLInputElement} campo Senha a apagar e ocultar.
 * @returns {void}
 */
export function limparSenha(campo) {
  campo.value = "";
  campo.type = "password";
  // Alterar value por código não dispara input.
  campo.dispatchEvent(new Event("ocultar-senha"));
}

for (const grupo of document.querySelectorAll(".campo-senha")) {
  const campo = grupo.querySelector("input");
  const botao = grupo.querySelector("button");
  const rotulo =
    document
      .querySelector('label[for="' + campo.id + '"]')
      ?.textContent.trim()
      .toLowerCase() || "senha";
  /**
   * @param {boolean} [ocultar] Força a ocultação ao encerrar a interação.
   * @returns {void}
   */
  function atualizar(ocultar = false) {
    if (ocultar) campo.type = "password";
    const visivel = campo.type === "text";
    botao.disabled = campo.disabled;
    botao.setAttribute("aria-pressed", String(visivel));
    botao.setAttribute("aria-label", (visivel ? "Ocultar " : "Mostrar ") + rotulo);
  }
  botao.addEventListener("click", () => {
    campo.type = campo.type === "password" ? "text" : "password";
    atualizar();
  });
  campo.addEventListener("ocultar-senha", () => atualizar(true));
  campo.addEventListener("input", () => atualizar(!campo.value));
  campo.form?.addEventListener("reset", () => atualizar(true));
  grupo.closest("dialog")?.addEventListener("close", () => atualizar(true));
  window.addEventListener("pagehide", () => atualizar(true));
  // Os fluxos da página continuam responsáveis pelo bloqueio do input.
  new MutationObserver(() => atualizar(!campo.value)).observe(campo, {
    attributes: true,
    attributeFilter: ["disabled"],
  });
  atualizar(true);
}
