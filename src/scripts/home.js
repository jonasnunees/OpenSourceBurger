import { serviceHours } from "../config/store.js";

function createTime(value) {
  const time = document.createElement("time");
  time.dateTime = value;
  time.textContent = value;
  return time;
}

function renderServiceHours() {
  const rows = serviceHours.map(({ day, hours }) => {
    const row = document.createElement("tr");
    const dayCell = document.createElement("th");
    dayCell.scope = "row";
    dayCell.textContent = day;

    const hoursCell = document.createElement("td");
    if (hours) {
      hoursCell.append(createTime(hours.opens), " às ", createTime(hours.closes));
    } else {
      hoursCell.textContent = "Fechado";
    }

    row.append(dayCell, hoursCell);
    return row;
  });

  document.querySelector("#hours-list").replaceChildren(...rows);
}

renderServiceHours();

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
