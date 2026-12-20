/** @file Estados visuais comuns aos formulários de autenticação. */

/**
 * @param {HTMLFormElement} formulario Formulário ativo.
 * @param {boolean} ocupado Há uma requisição em curso.
 * @param {boolean} [pronto] Permite editar ao terminar.
 * @returns {void}
 */
export function atualizarFormulario(formulario, ocupado, pronto = true) {
  formulario.setAttribute("aria-busy", String(ocupado));
  // O fieldset preserva bloqueios individuais, como o prazo de reenvio.
  const grupo = formulario.querySelector("fieldset");
  const controles = grupo ? [grupo] : formulario.querySelectorAll("input, button");
  for (const controle of controles) controle.disabled = ocupado || !pronto;
}

/**
 * @param {HTMLElement} elemento Região de mensagem.
 * @param {string} texto Resposta para o usuário.
 * @returns {void}
 */
export function anunciar(elemento, texto) {
  elemento.textContent = texto;
  elemento.hidden = false;
  elemento.focus();
}
