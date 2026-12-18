import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarCodigo, validarCampanha } from '../src/scripts/regras-cupons.js';
import { processarPedido } from '../server/pedidos.js';
import { criarHandlerCadastro } from '../server/cadastro.js';
import { resumoPedido } from '../src/scripts/mensagem-pedido.js';
import { cotarCupomCarrinho } from '../server/cupons.js';
const produto={id:'burger',name:'Hambúrguer',categoryId:'burgers',price:2500,optionGroups:[],available:true};
const entrada=()=>({identificacao:'conta',nome:'Ana Silva',telefone:'22999998888',modalidade:'retirada',itens:[{productId:'burger',selections:{},quantity:2,notes:''}],pagamento:{forma:'pix'},observacoes:'',cupom:'TESTE'});
const usuario={id:'conta-a',confirmado:true};
const config={segredo:'a'.repeat(64),origem:'https://burger.example'};
const cupom={codigo:'TESTE',desconto:500};
const deps={aberta:()=>true,produtos:async()=>[produto],banco:async()=>null,cupons:async(u,c)=>{assert.equal(u,usuario);assert.equal(c.subtotal,5000);return cupom;}};
test('carrinho calcula o subtotal pelo catálogo sem depender da modalidade ou do total enviado', async () => {
  const promocao = { ...produto, categoryId: 'promotions', modalidades: ['entrega'] };
  const itens = entrada().itens.map(item => ({ ...item, price: 1 }));
  const resultado = await cotarCupomCarrinho(usuario, {
    acao: 'aplicar-carrinho', codigo: ' teste ', subtotal: 99999, itens,
  }, { ...deps, produtos: async () => [promocao] });
  assert.deepEqual(resultado, { subtotal: 5000, cupom });
});

test('somente aplicação explícita recebe cupom novo e a revalidação usa a quantidade atual', async () => {
  const chamadas = [];
  let recebido = false;
  const cupons = async (dono, operacao) => {
    assert.equal(dono, usuario);
    chamadas.push(operacao.acao);
    if (operacao.acao === 'receber') { recebido = true; return; }
    if (!recebido) throw Object.assign(new Error('Cupom ainda não recebido.'), { codigo: 'COUPON_MISSING' });
    if (operacao.subtotal < 5000) throw new Error('Valor mínimo.');
    return cupom;
  };
  const corpo = { acao: 'validar-carrinho', codigo: 'TESTE', itens: entrada().itens };
  const dependencias = { ...deps, cupons };
  await assert.rejects(cotarCupomCarrinho(null, corpo, dependencias), /conta confirmada/);
  await assert.rejects(cotarCupomCarrinho(usuario, corpo, dependencias), /não recebido/);
  assert.deepEqual(chamadas, ['validar']);
  await cotarCupomCarrinho(usuario, { ...corpo, acao: 'aplicar-carrinho' }, dependencias);
  assert.deepEqual(chamadas, ['validar', 'validar', 'receber', 'validar']);
  corpo.itens[0].quantity = 1;
  await assert.rejects(cotarCupomCarrinho(usuario, corpo, dependencias), /Valor mínimo/);
});
test('campanha exige limites, datas coerentes, valores inteiros e público explícito',()=>{
  const c={codigo:'TESTE',tipo:'percentual',valor:1000,minimo:0,teto:2000,limite:null,inicio:'2026-12-16T18:00:00-03:00',distribuicaoFim:'2026-12-17T18:00:00-03:00',usoFim:'2027-01-17T18:00:00-03:00',publico:[]};
  assert.equal(validarCampanha(c),c);
  for(const alteracao of [{valor:10001},{teto:0},{minimo:-1},{valor:1.5},{limite:0},{publico:['x']},{usoFim:c.inicio}]) assert.throws(()=>validarCampanha({...c,...alteracao}));
  assert.equal(normalizarCodigo(' teste '),'TESTE');assert.equal(normalizarCodigo('<script>'),'');
});
test('revisão calcula cupom no servidor, ignora desconto enviado e assina o total real',async()=>{
  const e={...entrada(),desconto:4999,total:1};
  const r=await processarPedido({acao:'revisar',entrada:e},usuario,config,deps);
  assert.equal(r.dados.subtotal,5000);assert.equal(r.dados.total,4500);assert.deepEqual(r.dados.cupom,cupom);
  assert.match(resumoPedido({dados:r.dados},false),/Cupom TESTE: desconto/);
});
test('troco considera o total após cupom e resgate impede combinação',async()=>{
  const e=entrada();e.pagamento={forma:'dinheiro',precisaTroco:true,trocoPara:4500};
  assert.equal((await processarPedido({acao:'revisar',entrada:e},usuario,config,deps)).dados.total,4500);
  e.pagamento.trocoPara=4499;
  await assert.rejects(processarPedido({acao:'revisar',entrada:e},usuario,config,deps),/suficiente/);
  await assert.rejects(processarPedido({acao:'revisar',entrada:{...entrada(),resgate:'x'}},usuario,config,deps),/combinado com resgate/);
});
test('registro revalida cupom e recusa mudança de benefício antes de gravar',async()=>{
  const r=await processarPedido({acao:'revisar',entrada:entrada()},usuario,config,deps);
  const c={acao:'registrar',entrada:entrada(),chave:'12345678-1234-4234-8234-123456789abc',segredo:'c'.repeat(64),revisao:r.revisao};
  await assert.rejects(processarPedido(c,usuario,config,{...deps,cupons:async()=>({...cupom,desconto:600})}),/mudaram/);
  for(const mensagem of ['Cupom expirado','Cupom utilizado','Mínimo não atendido']) await assert.rejects(processarPedido(c,usuario,config,{...deps,cupons:async()=>{throw new Error(mensagem);}}),new RegExp(mensagem));
});
test('cupom exige conta confirmada; visitante não pode aplicar código',async()=>{
  await assert.rejects(processarPedido({acao:'revisar',entrada:{...entrada(),identificacao:'visitante'}},null,config,{...deps,cupons:undefined}),/conta confirmada/);
});
test('API de cupons bloqueia sessão ausente e CSRF antes da operação',async()=>{
  let chamadas=0;
  const handler=criarHandlerCadastro({configuracao:()=>config,migracao:async()=>{},limitar:async()=>true,provedor:async()=>({ok:true,corpo:null,cookies:[]}),cupons:async()=>{chamadas++;}});
  async function req(origin) {let out;const res={setHeader(){},end(s){out=s;}};await handler({url:'/api/auth/cupons',method:'POST',headers:{origin,'x-osb-request':'1','content-type':'application/json'},body:{acao:'listar',dono:'outra-conta'}},res);return res.statusCode;}
  assert.equal(await req(config.origem),401);assert.equal(await req('https://outro.example'),403);assert.equal(chamadas,0);
});
test('API passa exclusivamente a identidade do provedor e não armazena resposta em cache',async()=>{
  const user={id:'conta-real',email:'ana@example.invalid',emailVerified:true};
  const sessao={user,session:{userId:user.id,createdAt:new Date(Date.now()-1000).toISOString(),expiresAt:new Date(Date.now()+3600000).toISOString()}};
  let chamadas=0;
  const handler=criarHandlerCadastro({configuracao:()=>config,migracao:async()=>{},limitar:async()=>true,provedor:async()=>({ok:true,corpo:sessao,cookies:[]}),cupons:async(u)=>{chamadas++;assert.equal(u.id,user.id);return [];}});
  let texto;const headers={};const res={setHeader(k,v){headers[k]=v;},end(s){texto=s;}};
  await handler({url:'/api/auth/cupons',method:'POST',headers:{origin:config.origem,'x-osb-request':'1','content-type':'application/json'},body:{acao:'listar',dono:'outra-conta'}},res);
  assert.equal(res.statusCode,200);assert.equal(chamadas,1);assert.equal(headers['Cache-Control'],'no-store');assert.deepEqual(JSON.parse(texto).resultado,[]);
});
test('repetir pedido registrado não revalida nem consome novamente o cupom',async()=>{
  const salvo={numero:'17',dados:{cupom,total:4500}};
  const r=await processarPedido({acao:'registrar',chave:'12345678-1234-4234-8234-123456789abc',segredo:'c'.repeat(64),entrada:entrada()},usuario,config,{banco:async()=>salvo,cupons:async()=>{throw new Error('Não deveria consumir de novo');},produtos:async()=>{throw new Error('Não deveria recalcular histórico');}});
  assert.deepEqual(r.pedido,salvo);
});
