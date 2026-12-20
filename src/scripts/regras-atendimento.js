/** @file Agenda semanal no horário da loja. */

const DIAS_SEMANA = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FUSO_LOJA = "America/Sao_Paulo";
// Um intervalo por dia, no mesmo dia civil, com precisão de minutos.
export const diasAtendimento = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];
/**
 * Exige dias em ordem e horários nulos nos dias inativos.
 * @param {Object} dados Agenda e pausa manual.
 * @returns {Object} Agenda original.
 * @throws {Error} Semana ou intervalo inválido.
 */
export function validarAtendimento(dados) {
  if (
    typeof dados?.aceitando !== "boolean" ||
    !Array.isArray(dados.horarios) ||
    dados.horarios.length !== DIAS_SEMANA.length
  )
    throw new Error("Confira os sete dias da semana.");
  /**
   * Exige hora de 00:00 a 23:59.
   * @param {unknown} valor Horário informado.
   * @returns {boolean} Indica hora válida.
   */
  const hora = (valor) => typeof valor === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(valor);
  dados.horarios.forEach((dia, indice) => {
    if (
      !dia ||
      Object.keys(dia).some((k) => !["dia", "ativo", "abre", "fecha"].includes(k)) ||
      dia.dia !== indice ||
      typeof dia.ativo !== "boolean" ||
      (dia.ativo
        ? !hora(dia.abre) || !hora(dia.fecha) || dia.abre >= dia.fecha
        : dia.abre !== null || dia.fecha !== null)
    )
      throw new Error("Informe abertura anterior ao fechamento em cada dia ativo.");
  });
  return dados;
}
/**
 * Inclui o minuto do fechamento e respeita a pausa manual.
 * @param {Object} dados Agenda da loja.
 * @param {Date} [agora] Instante consultado.
 * @returns {boolean} Indica se aceita pedidos.
 * @throws {Error} Agenda inválida.
 */
export function atendimentoAberto(dados, agora = new Date()) {
  validarAtendimento(dados);
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: FUSO_LOJA,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(agora)
      .map((p) => [p.type, p.value]),
  );
  const dia = dados.horarios[DIAS_SEMANA.indexOf(partes.weekday)];
  const hora = `${partes.hour}:${partes.minute}`;
  return dados.aceitando && dia.ativo && hora >= dia.abre && hora <= dia.fecha;
}
