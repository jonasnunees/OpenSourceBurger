/** Ativa o retorno ao topo somente nas páginas que fornecem o botão. */
export function setupBackToTop({ targetSelector = "#legal-titulo" } = {}) {
  const button = document.querySelector("[data-back-to-top]");
  const title = document.querySelector(targetSelector);
  if (!button || !title) return;

  function updateVisibility() {
    const visible = window.scrollY >= window.innerHeight;
    button.classList.toggle("is-visible", visible);
    button.inert = !visible;
  }

  button.addEventListener("click", () => {
    title.focus({ preventScroll: true });
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  });

  window.addEventListener("scroll", updateVisibility, { passive: true });
  window.addEventListener("resize", updateVisibility);
  updateVisibility();
}
