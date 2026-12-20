/** @file Monta a navegação e mantém os horários da página inicial sincronizados com a loja. */
import { consultarSituacaoAtendimento } from "./aviso-loja-fechada.js";
import { diasAtendimento, validarAtendimento } from "./regras-atendimento.js";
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
function criarHora(value) {
  const time = document.createElement("time");
  time.dateTime = value;
  time.textContent = value;
  return time;
}

/**
 * Marca o dia de Brasília mesmo quando a loja está fechada.
 * @param {{dia:number, ativo:boolean, abre:string|null, fecha:string|null}} horario Dia validado.
 * @param {string} hoje Nome do dia segundo o relógio do servidor.
 * @returns {HTMLTableRowElement} Linha com cabeçalho e intervalo ou indicação de fechamento.
 */
function criarLinha(horario, hoje) {
  const linha = document.createElement("tr");
  const dia = document.createElement("th");
  dia.scope = "row";
  dia.textContent = diasAtendimento[horario.dia];
  if (dia.textContent.toLocaleLowerCase("pt-BR") === hoje) {
    linha.setAttribute("aria-current", "date");
  }

  const intervalo = document.createElement("td");
  if (horario.ativo) {
    intervalo.append(criarHora(horario.abre), " às ", criarHora(horario.fecha));
  } else {
    intervalo.textContent = "Fechado";
  }
  linha.append(dia, intervalo);
  return linha;
}

// A navegação já consulta o atendimento para o aviso de loja fechada.
// Compartilhamos essa requisição e montamos a tabela uma só vez por consulta.
let carregando = false;
/**
 * Atualiza a tabela sem duplicar consultas simultâneas.
 * @returns {Promise<void>} Conclui a atualização.
 */
async function atualizarHorarios() {
  if (carregando) return;
  carregando = true;
  lista.setAttribute("aria-busy", "true");
  try {
    const dados = await consultarSituacaoAtendimento();
    validarAtendimento(dados);
    const hoje = weekdayFormatter.format(new Date(dados.agora));
    const linhas = dados.horarios.map((dia) => criarLinha(dia, hoje));
    // Troca a semana de uma vez para remover o destaque anterior sem piscar a tabela.
    lista.replaceChildren(...linhas);
    atualizarAviso(dados.aceitando ? "" : "Novos pedidos temporariamente pausados. Você pode consultar o catálogo.");
  } catch {
    lista.replaceChildren();
    atualizarAviso("Não foi possível consultar os horários. Feche e abra novamente para tentar.");
  } finally {
    carregando = false;
    lista.removeAttribute("aria-busy");
  }
}

/**
 * Remove o aviso opcional anterior e exibe apenas mensagens necessárias.
 * @param {string} mensagem Texto ou vazio para limpar.
 * @returns {void}
 */
function atualizarAviso(mensagem) {
  hoursDialog.querySelector("[data-hours-status]")?.remove();
  if (!mensagem) return;
  const aviso = document.createElement("p");
  aviso.dataset.hoursStatus = "";
  aviso.setAttribute("role", "status");
  aviso.textContent = mensagem;
  hoursDialog.append(aviso);
}
void atualizarHorarios();

// Recalcula ao voltar à página e a cada minuto enquanto o modal está visível.
// Recriar as linhas remove o destaque do dia anterior após a virada da data.
window.addEventListener("pageshow", evento => {
  // A primeira exibição já foi atendida na inicialização do módulo.
  if (evento.persisted) void atualizarHorarios();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) atualizarHorarios();
});
window.setInterval(() => {
  if (hoursDialog.open && !document.hidden) atualizarHorarios();
}, 60_000);

// Cada botão marcado abre o diálogo nativo, que mantém o foco dentro do modal.
for (const trigger of document.querySelectorAll("[data-open-hours]")) {
  trigger.addEventListener("click", () => {
    atualizarHorarios();
    hoursDialog.showModal();
  });
}
