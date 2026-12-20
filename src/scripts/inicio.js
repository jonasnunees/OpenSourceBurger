/** Monta a navegação e mantém os horários da página inicial sincronizados com a loja. */
import { consultarSituacaoAtendimento } from './aviso-loja-fechada.js';
import { diasAtendimento, validarAtendimento } from './regras-atendimento.js';
import { mountNavigation } from "../components/navegacao.js";

// Insere o menu no contêiner marcado no HTML. Os destinos comuns são resolvidos pelo componente.
const menu = document.querySelector("[data-navigation]");
const hoursDialog = document.querySelector("#horarios");
const lista = document.querySelector("#hours-list");
if (!menu || !hoursDialog || !lista) throw new Error("A página inicial exige menu, diálogo e tabela de horários.");
mountNavigation(menu);

// Usa o dia da loja no horário de Brasília, mesmo para visitantes em outros fusos.
const weekdayFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  weekday: "long",
});

/**
 * Cria um horário legível também pelo navegador.
 * @param {string} value Hora da loja.
 * @returns {HTMLTimeElement} Horário formatado.
 */
function createTime(value) {
  const time = document.createElement("time");
  time.dateTime = value;
  time.textContent = value;
  return time;
}

// A navegação já consulta o atendimento para o aviso de loja fechada.
// Compartilhamos essa requisição e montamos a tabela uma só vez por consulta.
let carregando = false;
/**
 * Atualiza a tabela sem duplicar consultas simultâneas.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function renderServiceHours() {
  if (carregando) return;
  carregando = true;
  lista.setAttribute('aria-busy', 'true');
  try {
    const dados = await consultarSituacaoAtendimento();
    validarAtendimento(dados);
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

    lista.replaceChildren(...rows);
    atualizarAviso(dados.aceitando ? '' : 'Novos pedidos temporariamente pausados. Você pode consultar o catálogo.');
  } catch {
    lista.replaceChildren();
    atualizarAviso('Não foi possível consultar os horários. Feche e abra novamente para tentar.');
  } finally {
    carregando = false;
    lista.removeAttribute('aria-busy');
  }
}

/**
 * Remove o aviso opcional anterior e exibe apenas mensagens necessárias.
 * @param {string} mensagem Texto ou vazio para limpar.
 */
function atualizarAviso(mensagem) {
  document.querySelector('[data-hours-status]')?.remove();
  if (!mensagem) return;
  const aviso = document.createElement('p');
  aviso.dataset.hoursStatus = '';
  aviso.setAttribute('role', 'status');
  aviso.textContent = mensagem;
  hoursDialog.append(aviso);
}
void renderServiceHours();

// Recalcula ao voltar à página e a cada minuto enquanto o modal está visível.
// Recriar as linhas remove o destaque do dia anterior após a virada da data.
window.addEventListener("pageshow", evento => {
  // A primeira exibição já foi atendida na inicialização do módulo.
  if (evento.persisted) void renderServiceHours();
});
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
