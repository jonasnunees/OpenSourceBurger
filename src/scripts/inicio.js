import { serviceHours } from "../config/estabelecimento.js";
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"), {
  destinations: {
    "Programa de Fidelidade": "pages/programa-fidelidade.html",
    "Localização": "pages/localizacao.html",
    "Área de Entrega": "pages/area-de-entrega.html",
    "Termos de Uso": "pages/termos-de-uso.html",
    "Política de Privacidade": "pages/politica-de-privacidade.html",
  },
});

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

for (const trigger of document.querySelectorAll("[data-open-hours]")) {
  trigger.addEventListener("click", () => {
    hoursDialog.showModal();
  });
}
