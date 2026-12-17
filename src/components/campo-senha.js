// Comportamento único para senhas em páginas e modais.
for (const grupo of document.querySelectorAll('.campo-senha')) {
  const campo = grupo.querySelector('input');
  const botao = grupo.querySelector('button');
  const rotulo = document.querySelector('label[for="' + campo.id + '"]')?.textContent.trim().toLowerCase() || 'senha';
  function atualizar(ocultar = false) {
    if (ocultar || !campo.value) campo.type = 'password';
    const visivel = campo.type === 'text';
    botao.disabled = campo.disabled;
    botao.setAttribute('aria-pressed', String(visivel));
    botao.setAttribute('aria-label', (visivel ? 'Ocultar ' : 'Mostrar ') + rotulo);
  }
  botao.addEventListener('click', () => {
    campo.type = campo.type === 'password' ? 'text' : 'password';
    // Permite alternar inclusive antes de começar a digitar.
    const visivel = campo.type === 'text';
    botao.setAttribute('aria-pressed', String(visivel));
    botao.setAttribute('aria-label', (visivel ? 'Ocultar ' : 'Mostrar ') + rotulo);
  });
  campo.addEventListener('input', () => atualizar());
  campo.form?.addEventListener('reset', () => atualizar(true));
  grupo.closest('dialog')?.addEventListener('close', () => atualizar(true));
  window.addEventListener('pagehide', () => atualizar(true));
  // Os fluxos da página continuam responsáveis pelo bloqueio do input.
  new MutationObserver(() => atualizar()).observe(campo, { attributes: true, attributeFilter: ['disabled'] });
  atualizar(true);
}
