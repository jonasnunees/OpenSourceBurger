// Monta o menu e preenche o modal de horários usando os dados do estabelecimento.
import { serviceHours } from "../config/estabelecimento.js";
import { mountNavigation } from "../components/navegacao.js";

// Insere o menu no contêiner marcado no HTML. Os destinos comuns são resolvidos pelo componente.
mountNavigation(document.querySelector("[data-navigation]"));

// Usa o dia da loja no horário de Brasília, mesmo para visitantes em outros fusos.
const weekdayFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  weekday: "long",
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
  const currentDay = weekdayFormatter.format(new Date());
  const rows = serviceHours.map(({ day, hours }) => {
    const row = document.createElement("tr");
    if (day.toLocaleLowerCase("pt-BR") === currentDay) {
      row.setAttribute("aria-current", "date");
    }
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

// Recalcula ao voltar à página e a cada minuto enquanto o modal está visível.
// Recriar as linhas remove o destaque do dia anterior após a virada da data.
window.addEventListener("pageshow", renderServiceHours);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) renderServiceHours();
});
window.setInterval(() => {
  if (hoursDialog.open && !document.hidden) renderServiceHours();
}, 60_000);

// Cada botão marcado abre o diálogo nativo, que mantém o foco dentro do modal.
for (const trigger of document.querySelectorAll("[data-open-hours]")) {
  trigger.addEventListener("click", () => {
    renderServiceHours();
    hoursDialog.showModal();
  });
}
