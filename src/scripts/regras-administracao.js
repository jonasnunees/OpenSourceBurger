// A interface usa a mesma sequência do servidor. O banco repete a validação
// dentro da transação, pois o navegador nunca concede uma permissão.
export const situacoesPedido = Object.freeze({
  registrado: 'Aguardando confirmação', confirmado: 'Confirmado', em_preparo: 'Em preparo',
  saiu_entrega: 'Saiu para entrega', pronto_retirada: 'Pronto para retirada',
  concluido: 'Concluído', cancelado: 'Cancelado',
});
export function proximasSituacoes(situacao, modalidade) {
  const proxima = { registrado: 'confirmado', confirmado: 'em_preparo',
    em_preparo: modalidade === 'entrega' ? 'saiu_entrega' : 'pronto_retirada',
    saiu_entrega: 'concluido', pronto_retirada: 'concluido' }[situacao];
  return proxima ? [proxima, 'cancelado'] : [];
}
export function validarOperacaoAdmin(corpo) {
  const erro = () => { throw Object.assign(new Error('Confira os dados da operação.'), { status: 400 }); };
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) erro();
  const campos = {
    sessao: [], pedidos: ['inicio','fim','situacao','pagina'], resumo: ['inicio','fim'],
    detalhes: ['numero'], produtos: [], equipe: [], auditoria: ['pagina'],
    situacao: ['numero','versao','situacao','motivo','chave'],
    disponibilidade: ['id','anterior','disponivel','chave'],
    permissao: ['conta','anterior','permissao','chave'],
  }[corpo.acao];
  if (!campos || Object.keys(corpo).some(c => c !== 'acao' && !campos.includes(c))) erro();
  if (['pedidos','resumo'].includes(corpo.acao)) {
    const data = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
    if (!data(corpo.inicio) || !data(corpo.fim) || corpo.fim < corpo.inicio || (Date.parse(corpo.fim)-Date.parse(corpo.inicio))/86400000 > 366) erro();
    if (corpo.acao === 'pedidos' && corpo.situacao !== '' && !Object.hasOwn(situacoesPedido,corpo.situacao)) erro();
  }
  if (['pedidos','auditoria'].includes(corpo.acao) && (!Number.isSafeInteger(corpo.pagina) || corpo.pagina < 0 || corpo.pagina > 10000)) erro();
  if (['detalhes','situacao'].includes(corpo.acao) && (typeof corpo.numero !== 'string' || !/^[1-9]\d{0,17}$/.test(corpo.numero))) erro();
  if (['situacao','disponibilidade','permissao'].includes(corpo.acao) && !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(corpo.chave ?? '')) erro();
  if (corpo.acao === 'situacao') {
    if (!Number.isSafeInteger(corpo.versao) || corpo.versao < 0 || !Object.hasOwn(situacoesPedido,corpo.situacao) || typeof corpo.motivo !== 'string' || corpo.motivo.length > 300 || (corpo.situacao === 'cancelado' && corpo.motivo.trim().length < 3) || (corpo.situacao !== 'cancelado' && corpo.motivo !== '')) erro();
  }
  if (corpo.acao === 'disponibilidade' && (typeof corpo.id !== 'string' || !corpo.id || corpo.id.length > 200 || typeof corpo.anterior !== 'boolean' || typeof corpo.disponivel !== 'boolean' || corpo.anterior === corpo.disponivel)) erro();
  if (corpo.acao === 'permissao' && (typeof corpo.conta !== 'string' || !corpo.conta || corpo.conta.length > 200 || !['admin','employee','remove'].includes(corpo.permissao) || ![null,'admin','employee'].includes(corpo.anterior))) erro();
  return corpo;
}
