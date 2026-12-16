import test from 'node:test';
import assert from 'node:assert/strict';
import { criarHandlerCadastro } from '../server/cadastro.js';
import { processarAdministracao } from '../server/administracao.js';
import { validarOperacaoAdmin, proximasSituacoes, precoEmCentavos } from '../src/scripts/regras-administracao.js';
import { resumoPedido } from '../src/scripts/mensagem-pedido.js';

const config={origem:'https://burger.example',segredo:'c'.repeat(64)};
const chave='12345678-1234-4234-8234-123456789abc';
const usuario={id:'conta-confirmada',email:'equipe@example.com',emailVerified:true};
const sessao=()=>({user:usuario,session:{userId:usuario.id,createdAt:new Date(Date.now()-1000).toISOString(),expiresAt:new Date(Date.now()+3600000).toISOString()}});
function ambiente(opcoes={}) {
  let consultas=0;
  const handler=criarHandlerCadastro({configuracao:()=>config,migracao:async()=>{},limitar:async()=>true,
    provedor:async()=>({ok:true,corpo:sessao(),cookies:[]}),
    administracaoBanco:async(u,p)=>{consultas++;assert.equal(u.id,usuario.id);return {permissao:'employee'};},...opcoes});
  return {get consultas(){return consultas;},async req(body,headers={},method='POST') {
    let texto;const cabecalhos={};const res={setHeader(k,v){cabecalhos[k]=v;},end(v){texto=v;}};
    await handler({url:'/api/auth/administracao',method,body,headers:{origin:config.origem,'content-type':'application/json','x-osb-request':'1',...headers}},res);
    return {status:res.statusCode,dados:JSON.parse(texto),cabecalhos};
  }};
}
test('admin: sessão ausente ou não confirmada impede acesso antes da consulta ao banco',async()=>{
  for(const corpo of [null,{...sessao(),user:{...usuario,emailVerified:false}}]) {
    const app=ambiente({provedor:async()=>({ok:true,corpo,cookies:[]})});
    const r=await app.req({acao:'sessao'});assert.ok([401,403].includes(r.status));assert.equal(app.consultas,0);
  }
});
test('admin: CSRF, método, corpo grande e identidade injetada são recusados',async()=>{
  const app=ambiente();
  assert.equal((await app.req({acao:'sessao'},{origin:'https://outro.example'})).status,403);
  assert.equal((await app.req({acao:'sessao'},{'x-osb-request':''})).status,403);
  assert.equal((await app.req(undefined,{},'GET')).status,405);
  assert.equal((await app.req({acao:'sessao',id:'outra-conta'})).status,400);
  assert.equal((await app.req({acao:'sessao',extra:'x'.repeat(12000)})).status,413);
  assert.equal(app.consultas,0);
});
test('admin: permissão é relida no banco em cada chamada e revogação não usa cache',async()=>{
  let chamadas=0;
  const app=ambiente({administracaoBanco:async()=>{if(++chamadas===1)return {permissao:'employee'};throw new Error('FORBIDDEN');}});
  const r=await app.req({acao:'sessao'});assert.equal(r.status,200);assert.equal(r.cabecalhos['Cache-Control'],'no-store');
  assert.equal((await app.req({acao:'sessao'})).status,403);assert.equal(chamadas,2);
});
test('admin: falha de banco nunca se transforma em confirmação de operação',async()=>{
  const app=ambiente({administracaoBanco:async()=>{throw new Error('credencial interna');}});
  const r=await app.req({acao:'situacao',numero:'1',versao:0,situacao:'confirmado',motivo:'',chave});
  assert.equal(r.status,503);assert.ok(!JSON.stringify(r.dados).includes('credencial interna'));
});
test('admin: conflito de versão e transição inválida retornam conflito compreensível',async()=>{
  for(const codigo of ['STALE_RECORD','INVALID_TRANSITION','REQUEST_CHANGED']) {
    await assert.rejects(processarAdministracao({id:usuario.id,confirmado:true},{acao:'sessao'},async()=>{throw new Error(codigo);}),e=>e.status===409);
  }
});
test('admin: valida modalidade, motivo, versão, período e tentativa sem aceitar campos extras',()=>{
  assert.deepEqual(proximasSituacoes('em_preparo','entrega'),['saiu_entrega','cancelado']);
  assert.deepEqual(proximasSituacoes('em_preparo','retirada'),['pronto_retirada','cancelado']);
  for(const situacao of ['concluido','cancelado']) assert.deepEqual(proximasSituacoes(situacao,'entrega'),[]);
  const op={acao:'situacao',numero:'1',versao:0,situacao:'cancelado',motivo:'Solicitado pelo cliente',chave};
  assert.equal(validarOperacaoAdmin(op),op);
  for(const extra of [{versao:-1},{numero:'1 OR 1=1'},{motivo:''},{chave:'incorreta'},{autor:'injetado'}]) assert.throws(()=>validarOperacaoAdmin({...op,...extra}));
  for(const periodo of [{inicio:'2026-02-30',fim:'2026-03-01'},{inicio:'2026-12-16',fim:'2026-12-15'},{inicio:'2024-01-01',fim:'2026-12-16'}]) assert.throws(()=>validarOperacaoAdmin({acao:'pedidos',...periodo,pagina:0,situacao:''}));
});
test('admin: disponibilidade exige booleanos, mudança real e identidade exclusiva da sessão', async () => {
  const operacao = {acao:'disponibilidade',id:'produto-1',anterior:true,disponivel:false,chave};
  for (const extra of [{anterior:'true'}, {disponivel:0}, {disponivel:true}, {id:''}, {autor:'outra-conta'}]) {
    assert.throws(() => validarOperacaoAdmin({...operacao,...extra}));
  }
  const app = ambiente({administracaoBanco:async (u,p) => {
    assert.equal(u.id,usuario.id);
    assert.deepEqual(p,operacao);
    return {salvo:true};
  }});
  assert.equal((await app.req(operacao)).status,200);
  const negado = ambiente({administracaoBanco:async () => {throw new Error('FORBIDDEN');}});
  assert.equal((await negado.req(operacao)).status,403);
  const conflito = ambiente({administracaoBanco:async () => {throw new Error('STALE_RECORD');}});
  assert.equal((await conflito.req(operacao)).status,409);
});
test('admin: preços usam centavos exatos e recusam arredondamentos ou valores inválidos', () => {
  for (const [entrada,esperado] of [['19,90',1990],['0.01',1],['12',1200],[' 1,5 ',150],['21474836,47',2147483647]]) assert.equal(precoEmCentavos(entrada),esperado);
  for (const entrada of ['0','-1','1e3','1.234','1,234','1.000,00','','NaN','21474836,48']) assert.throws(()=>precoEmCentavos(entrada));
});
test('admin: alteração de preço valida alvo, versão, valor e permissão pelo servidor', async () => {
  const op={acao:'preco',id:'produto-1',versao:0,grupo:'',opcao:'',anterior:1000,preco:1200,chave};
  assert.equal(validarOperacaoAdmin(op),op);
  for(const extra of [{preco:0},{preco:1.5},{preco:2147483648},{preco:1000},{versao:-1},{grupo:'tamanho'},{autor:'outro'},{anterior:'1000'}]) assert.throws(()=>validarOperacaoAdmin({...op,...extra}));
  const app=ambiente({administracaoBanco:async (u,p)=>{assert.equal(u.id,usuario.id);assert.deepEqual(p,op);return {salvo:true};}});
  assert.equal((await app.req(op)).status,200);
  for(const [codigo,status] of [['FORBIDDEN',403],['STALE_RECORD',409],['REQUEST_CHANGED',409],['NOT_FOUND',404]]) {
    const negado=ambiente({administracaoBanco:async()=>{throw new Error(codigo);}});
    assert.equal((await negado.req(op)).status,status);
  }
});
test('admin: limite persistente é aplicado antes de executar operação',async()=>{
  const app=ambiente({limitar:async()=>false});assert.equal((await app.req({acao:'sessao'})).status,429);assert.equal(app.consultas,0);
});
test('cliente: situação retornada pela equipe aparece no comprovante sem afirmar pagamento',()=>{
  const d={nome:'Teste',telefone:'22999999999',modalidade:'retirada',itens:[],subtotal:1000,taxa:0,total:1000,pagamento:{forma:'pix'}};
  const mensagem=resumoPedido({numero:'8',situacao:'em_preparo',dados:d});assert.match(mensagem,/Em preparo/);assert.doesNotMatch(mensagem,/pago|aceitou|Registrado -/);
});
