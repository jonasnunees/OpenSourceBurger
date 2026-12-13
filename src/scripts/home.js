const hoursDialog = document.querySelector("#horarios");
const siteMenu = document.querySelector(".site-menu");

for (const trigger of document.querySelectorAll("[data-open-hours]")) {
  trigger.addEventListener("click", () => {
    // Fechar o menu antes de abrir evita devolver o foco a um controle oculto.
    const openedFromMenu = siteMenu.contains(trigger);
    siteMenu.open = false;
    if (openedFromMenu) siteMenu.querySelector("summary").focus();
    hoursDialog.showModal();
  });
}
