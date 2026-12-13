// Compartilha o comportamento do botão de retorno ao topo entre as páginas que o utilizam.
/** Ativa o retorno ao topo somente nas páginas que fornecem o botão. */
export function setupBackToTop({ targetSelector = "#legal-titulo" } = {}) {
  const button = document.querySelector("[data-back-to-top]");
  const title = document.querySelector(targetSelector);
  if (!button || !title) return;

// Mostra o botão após uma altura de tela. inert impede cliques e foco enquanto ele estiver oculto.
  function updateVisibility() {
    const visible = window.scrollY >= window.innerHeight;
    button.classList.toggle("is-visible", visible);
    button.inert = !visible;
  }

// Leva o foco ao título sem salto imediato e depois rola a página, respeitando a redução de movimento.
  button.addEventListener("click", () => {
    title.focus({ preventScroll: true });
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  });

// Reavalia a visibilidade ao rolar ou redimensionar. passive permite rolagem sem aguardar este evento.
  window.addEventListener("scroll", updateVisibility, { passive: true });
  window.addEventListener("resize", updateVisibility);
  updateVisibility();
}
