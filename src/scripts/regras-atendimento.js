// Um intervalo por dia, no mesmo dia civil, com precisão de minutos.
export const diasAtendimento = ['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];
export function validarAtendimento(dados) {
  if (typeof dados?.aceitando !== 'boolean' || !Array.isArray(dados.horarios) || dados.horarios.length !== 7) throw new Error('Confira os sete dias da semana.');
  const hora = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  dados.horarios.forEach((dia,indice) => {
    if (!dia || Object.keys(dia).some(k=>!['dia','ativo','abre','fecha'].includes(k)) || dia.dia !== indice || typeof dia.ativo !== 'boolean' ||
        (dia.ativo ? !hora(dia.abre) || !hora(dia.fecha) || dia.abre >= dia.fecha : dia.abre !== null || dia.fecha !== null)) throw new Error('Informe abertura anterior ao fechamento em cada dia ativo.');
  });
  return dados;
}
export function atendimentoAberto(dados, agora = new Date()) {
  validarAtendimento(dados);
  const partes=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(agora).map(p=>[p.type,p.value]));
  const dia=dados.horarios[['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(partes.weekday)];
  const hora=`${partes.hour}:${partes.minute}`;
  return dados.aceitando && dia.ativo && hora >= dia.abre && hora <= dia.fecha;
}
