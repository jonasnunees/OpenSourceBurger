// Monta o menu e preenche o modal de horários usando os dados do estabelecimento.
import { diasAtendimento, validarAtendimento } from './regras-atendimento.js';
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
let consulta = 0;
async function renderServiceHours() {
  const numero=++consulta;
  const lista=document.querySelector('#hours-list');
  lista.setAttribute('aria-busy', 'true');
  try {
  const resposta=await fetch('/api/atendimento',{cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!resposta.ok) throw new Error('atendimento');
  const dados=await resposta.json(); validarAtendimento(dados);
  if(numero!==consulta) return;
  const serviceHours=dados.horarios.map(d=>({day:diasAtendimento[d.dia],hours:d.ativo?{opens:d.abre,closes:d.fecha}:null}));
  const currentDay = weekdayFormatter.format(new Date(dados.agora));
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
  atualizarAviso(dados.aceitando ? '' : 'Novos pedidos temporariamente pausados. Você pode consultar o catálogo.');
  } catch {
    if(numero!==consulta) return;
    lista.replaceChildren();
    atualizarAviso('Não foi possível consultar os horários. Feche e abra novamente para tentar.');
  } finally {
    if (numero === consulta) lista.removeAttribute('aria-busy');
  }
}

// Preenche a tabela assim que o módulo é executado.
// Cria um aviso somente quando há informação operacional ou falha a comunicar.
function atualizarAviso(mensagem) {
  document.querySelector('[data-hours-status]')?.remove();
  if (!mensagem) return;
  const aviso = document.createElement('p');
  aviso.dataset.hoursStatus = '';
  aviso.setAttribute('role', 'status');
  aviso.textContent = mensagem;
  document.querySelector('#horarios').append(aviso);
}
void renderServiceHours();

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
