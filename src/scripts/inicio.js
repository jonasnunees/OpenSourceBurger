// Monta o menu e preenche o modal de horários usando os dados do estabelecimento.
import { serviceHours } from "../config/estabelecimento.js";
import { mountNavigation } from "../components/navegacao.js";

// Insere o menu no contêiner marcado no HTML. Os caminhos abaixo partem desta página.
mountNavigation(document.querySelector("[data-navigation]"), {
  destinations: {
    "Programa de Fidelidade": "pages/programa-fidelidade.html",
    "Localização": "pages/localizacao.html",
    "Área de Entrega": "pages/area-de-entrega.html",
    "Termos de Uso": "pages/termos-de-uso.html",
    "Política de Privacidade": "pages/politica-de-privacidade.html",
  },
});

// Cria uma marcação de horário que pode ser entendida tanto por pessoas quanto pelo navegador.
function createTime(value) {
  const time = document.createElement("time");
  time.dateTime = value;
  time.textContent = value;
  return time;
}

// Transforma cada dia configurado em uma linha da tabela; horas nulas significam dia fechado.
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

// Preenche a tabela assim que o módulo é executado.
renderServiceHours();

const hoursDialog = document.querySelector("#horarios");

// Cada botão marcado abre o diálogo nativo, que mantém o foco dentro do modal.
for (const trigger of document.querySelectorAll("[data-open-hours]")) {
  trigger.addEventListener("click", () => {
    hoursDialog.showModal();
  });
}
