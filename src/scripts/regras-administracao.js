import { validarAtendimento } from './regras-atendimento.js';
import { validarArea } from './regras-entrega.js';
import { validarGrupoOpcoes } from './regras-opcoes.js';
import { validarCadastroProduto } from './regras-produtos.js';
import { validarPromocao } from './regras-promocoes.js';
import { validarPremio } from './regras-premios.js';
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
    preco: ['id','versao','grupo','opcao','anterior','preco','chave'],
    atendimento: [], salvar_atendimento: ['versao','aceitando','horarios','chave'],
    areas_entrega: [], salvar_area: ['id','versao','bairro','cidade','uf','taxa','disponivel','chave'],
    opcoes: [], salvar_opcoes: ['id','versao','grupo','chave'],
    cadastro_produtos: [], salvar_produto: ['id','versao','nome','descricao','categoria','imagem','preco','arquivado','chave'],
    promocoes: [], salvar_promocao: ['id','versao','titulo','descricao','imagem','preco','disponivel','modalidades','chave'],
    suspender_cupom: ['codigo','versao','suspensa','chave'],
    premios: [], salvar_premio: ['id','versao','ativo','nome','quantidade','produtos','opcao','chave'],
    permissao: ['conta','anterior','permissao','chave'],
  }[corpo.acao];
  if (!campos || Object.keys(corpo).some(c => c !== 'acao' && !campos.includes(c))) erro();
  if(corpo.acao==='salvar_premio'){validarPremio(corpo);if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(corpo.chave ?? ''))erro();}
  if(corpo.acao==='suspender_cupom' && (typeof corpo.codigo!=='string' || !/^[A-Z0-9_-]{3,40}$/.test(corpo.codigo) || !Number.isSafeInteger(corpo.versao) || corpo.versao<0 || corpo.versao>999999999 || typeof corpo.suspensa!=='boolean' || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(corpo.chave ?? '')))erro();
  if(corpo.acao==='salvar_promocao'){
    validarPromocao(corpo);
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(corpo.chave ?? ''))erro();
  }
  if(corpo.acao==='salvar_produto') {
    validarCadastroProduto(corpo);
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(corpo.chave ?? ''))erro();
  }
  if(corpo.acao==='salvar_opcoes') {
    validarGrupoOpcoes(corpo.grupo);
    if(typeof corpo.id!=='string' || !corpo.id || corpo.id.length>200 || !Number.isSafeInteger(corpo.versao) || corpo.versao<0 ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(corpo.chave ?? '')) erro();
  }
  if(corpo.acao==='salvar_area') {
    validarArea(corpo);
    if(typeof corpo.id!=='string' || corpo.id.length>200 || (corpo.id==='' ? corpo.versao!==null : !Number.isSafeInteger(corpo.versao) || corpo.versao<0) ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(corpo.chave ?? '')) erro();
  }
  if (corpo.acao === 'salvar_atendimento') {
    validarAtendimento(corpo);
    if (!Number.isSafeInteger(corpo.versao) || corpo.versao < 0 || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(corpo.chave ?? '')) erro();
  }
  if (['pedidos','resumo'].includes(corpo.acao)) {
    const data = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
    if (!data(corpo.inicio) || !data(corpo.fim) || corpo.fim < corpo.inicio || (Date.parse(corpo.fim)-Date.parse(corpo.inicio))/86400000 > 366) erro();
    if (corpo.acao === 'pedidos' && corpo.situacao !== '' && !Object.hasOwn(situacoesPedido,corpo.situacao)) erro();
  }
  if (['pedidos','auditoria'].includes(corpo.acao) && (!Number.isSafeInteger(corpo.pagina) || corpo.pagina < 0 || corpo.pagina > 10000)) erro();
  if (['detalhes','situacao'].includes(corpo.acao) && (typeof corpo.numero !== 'string' || !/^[1-9]\d{0,17}$/.test(corpo.numero))) erro();
  if (['situacao','disponibilidade','permissao','preco'].includes(corpo.acao) && !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(corpo.chave ?? '')) erro();
  if (corpo.acao === 'preco') {
    if (typeof corpo.id !== 'string' || !corpo.id || corpo.id.length > 200 ||
        !Number.isSafeInteger(corpo.versao) || corpo.versao < 0 ||
        ![corpo.grupo,corpo.opcao].every(v => typeof v === 'string' && v.length <= 200) ||
        Boolean(corpo.grupo) !== Boolean(corpo.opcao) ||
        ![corpo.anterior,corpo.preco].every(v => Number.isSafeInteger(v) && v > 0 && v <= 2147483647) || corpo.anterior === corpo.preco) erro();
  }
  if (corpo.acao === 'situacao') {
    if (!Number.isSafeInteger(corpo.versao) || corpo.versao < 0 || !Object.hasOwn(situacoesPedido,corpo.situacao) || typeof corpo.motivo !== 'string' || corpo.motivo.length > 300 || (corpo.situacao === 'cancelado' && corpo.motivo.trim().length < 3) || (corpo.situacao !== 'cancelado' && corpo.motivo !== '')) erro();
  }
  if (corpo.acao === 'disponibilidade' && (typeof corpo.id !== 'string' || !corpo.id || corpo.id.length > 200 || typeof corpo.anterior !== 'boolean' || typeof corpo.disponivel !== 'boolean' || corpo.anterior === corpo.disponivel)) erro();
  if (corpo.acao === 'permissao' && (typeof corpo.conta !== 'string' || !corpo.conta || corpo.conta.length > 200 || !['admin','employee','remove'].includes(corpo.permissao) || ![null,'admin','employee'].includes(corpo.anterior))) erro();
  return corpo;
}

// Converte reais digitados sem arredondar frações nem aceitar notação científica.
export function precoEmCentavos(valor) {
  if (typeof valor !== 'string' || !/^\d{1,8}([,.]\d{1,2})?$/.test(valor.trim())) throw new Error('Informe um preço em reais com até duas casas decimais.');
  const [reais,centavos=''] = valor.trim().replace(',','.').split('.');
  const total = Number(reais)*100 + Number(centavos.padEnd(2,'0'));
  if (total <= 0 || total > 2147483647) throw new Error('Informe um preço maior que zero e de até R$ 21.474.836,47.');
  return total;
}
