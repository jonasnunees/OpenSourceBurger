import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularRevisao } from '../src/scripts/regras-finalizacao.js';
import { atendimentoAberto } from '../src/scripts/regras-atendimento.js';
const agendaTeste={aceitando:true,horarios:Array.from({length:7},(_,dia)=>({dia,ativo:dia!==1,abre:dia===1?null:'18:00',fecha:dia===1?null:'23:59'}))};
const lojaAberta=agora=>atendimentoAberto(agendaTeste,agora);
import { processarPedido } from '../server/pedidos.js';
import { criarHandlerCadastro } from '../server/cadastro.js';
import { resumoPedido, linkPedido } from '../src/scripts/mensagem-pedido.js';

test('WhatsApp preserva os blocos e discrimina adicionais já incluídos no total', () => {
  const e = entrada();
  e.itens[0].selections = { extras: ['bacon', 'ovo'] };
  const personalizado = {
    ...produto,
    optionGroups: [{
      id: 'extras', minSelections: 0, maxSelections: 2,
      options: [
        { id: 'bacon', name: 'Bacon Picado', price: 350, available: true },
        { id: 'ovo', name: 'Ovo', price: 200, available: true },
      ],
    }],
  };
  const dados = calcularRevisao(e, [personalizado]);
  const mensagem = new URL(linkPedido({ numero: '12', dados })).searchParams.get('text').replaceAll('\u00a0', ' ');
  assert.match(mensagem, /\n\nCliente: Ana Silva/);
  assert.match(mensagem, /\n\n2 × Hambúrguer \(R\$ 30,50 cada\): R\$ 61,00\n\nAdicionais:\n- Bacon Picado \(R\$ 3,50 por unidade\)\n- Ovo \(R\$ 2,00 por unidade\)/);
  assert.match(mensagem, /\n\nSubtotal: R\$ 61,00\nTaxa: R\$ 0,00\nTotal: R\$ 61,00\n\nPagamento/);
  assert.match(mensagem, /\n\nObservações do pedido: Por favor, conferir\.\nOlá!/);
  const { variants, addOns, ...itemHistorico } = dados.itens[0];
  assert.match(resumoPedido({ numero: '12', dados: { ...dados, itens: [itemHistorico] } }), /Opções: Bacon Picado, Ovo/);
});

const produto={id:'burger',name:'Hambúrguer',categoryId:'burgers',description:'',price:2500,optionGroups:[],available:true};
const entrada=()=>({identificacao:'visitante',nome:'Ana Silva',telefone:'22999998888',modalidade:'retirada',itens:[{productId:'burger',selections:{},quantity:2,notes:'Sem cebola'}],pagamento:{forma:'pix'},observacoes:'Por favor, conferir.'});
const config={segredo:'a'.repeat(64),origem:'https://burger.example'};
const chave='12345678-1234-4234-8234-123456789abc',segredo='c'.repeat(64);
test('horário respeita Brasília, segunda, abertura, fechamento e virada do dia',()=>{
  for(const [data,esperado] of [['2026-12-14T22:00:00Z',false],['2026-12-15T20:59:59Z',false],['2026-12-15T21:00:00Z',true],['2026-12-16T02:59:59Z',true],['2026-12-16T03:00:00Z',false]]) assert.equal(lojaAberta(new Date(data)),esperado,data);
});
test('revisão calcula entrega e retirada em centavos e rejeita endereço fora da área',()=>{
  const e=entrada(); e.itens[0].price=1; e.taxa=0; e.total=1;
  assert.equal(calcularRevisao(e,[produto]).total,5000);
  e.modalidade='entrega'; e.endereco={destinatario:'Ana Silva',cep:'28940000',rua:'Rua A',numero:'12',complemento:'',bairro:'Baleia',cidade:'São Pedro da Aldeia',uf:'RJ',referencia:''};
  const areas=[{bairro:'Baleia',cidade:'São Pedro da Aldeia',uf:'RJ',taxa:300,disponivel:true}];
  assert.equal(calcularRevisao(e,[produto],{areas}).total,5300);
  e.endereco.bairro='Outro'; assert.throws(()=>calcularRevisao(e,[produto]),/fora da área/);
});
test('indisponibilidade, limites somados, resgate e troco insuficiente bloqueiam envio',()=>{
  assert.throws(()=>calcularRevisao(entrada(),[]),/indisponível/);
  let e=entrada(); e.itens=[{...e.itens[0],quantity:99},{...e.itens[0],quantity:1}]; assert.throws(()=>calcularRevisao(e,[produto]),/99/);
  e=entrada();e.itens=[];assert.throws(()=>calcularRevisao(e,[produto]),/carrinho/);
  e=entrada();e.pagamento={forma:'dinheiro',precisaTroco:true,trocoPara:4999};assert.throws(()=>calcularRevisao(e,[produto]),/suficiente/);
  e.pagamento.trocoPara=10000;assert.equal(calcularRevisao(e,[produto]).pagamento.trocoPara,10000);
  e.pagamento={forma:'dinheiro',precisaTroco:false};assert.equal(calcularRevisao(e,[produto]).pagamento.precisaTroco,false);
});
test('assinatura exige nova revisão quando preço, dados, identidade ou assinatura mudam',async()=>{
  const e=entrada(), deps={aberta:()=>true,produtos:async()=>[produto],banco:async()=>null};
  const r=await processarPedido({acao:'revisar',entrada:e},null,config,deps);
  const corpo={acao:'registrar',chave,segredo,entrada:e,revisao:r.revisao};
  await assert.rejects(processarPedido(corpo,null,config,{...deps,produtos:async()=>[{...produto,price:2600}]}),/mudaram/);
  await assert.rejects(processarPedido({...corpo,revisao:{...r.revisao,assinatura:'0'.repeat(64)}},null,config,deps),/mudaram/);
  await assert.rejects(processarPedido({...corpo,entrada:{...e,nome:'Outro Nome'}},null,config,deps),/mudaram/);
});
test('resposta perdida recupera o mesmo registro mesmo com loja fechada ou catálogo indisponível',async()=>{
  let registro=null,gravar=0;
  const deps={aberta:()=>true,produtos:async()=>[produto],banco:async(acao,u,k,s,e,d)=>{
    if(acao==='consultar') return registro;
    if(!registro){gravar++;registro={numero:'7',dados:d};throw new Error('resposta perdida');}
    return registro;
  }};
  const e=entrada(),r=await processarPedido({acao:'revisar',entrada:e},null,config,deps);
  const corpo={acao:'registrar',chave,segredo,entrada:e,revisao:r.revisao};
  await assert.rejects(processarPedido(corpo,null,config,deps),/perdida/);
  const recuperado=await processarPedido(corpo,null,config,{...deps,aberta:()=>false,produtos:async()=>{throw new Error();}});
  assert.equal(recuperado.pedido.numero,'7');assert.equal(gravar,1);
});
test('API exige origem e sessão para conta; visitante não pode definir dono e histórico exige login',async()=>{
  let chamadas=0;
  const handler=criarHandlerCadastro({configuracao:()=>config,migracao:async()=>{},limitar:async()=>true,provedor:async()=>({ok:true,corpo:null,cookies:[]}),processarPedido:async(c,u)=>{chamadas++;assert.equal(u,null);return {pedido:null};}});
  async function req(acao,body,extra={}) {
    let texto;const res={setHeader(){},end(s){texto=s;}};
    await handler({url:'/api/auth/'+acao,method:body?'POST':'GET',body,headers:{origin:config.origem,'x-osb-request':'1','content-type':'application/json',...extra}},res);
    return {status:res.statusCode,dados:JSON.parse(texto)};
  }
  assert.equal((await req('finalizar',{acao:'consultar',identificacao:'conta'})).status,401);
  assert.equal((await req('pedidos')).status,401);
  assert.equal((await req('finalizar',{identificacao:'visitante'},{origin:'https://outro.example'})).status,403);
  assert.equal((await req('finalizar',{acao:'consultar',identificacao:'visitante',ownerId:'outra-conta'})).status,200);
  assert.equal(chamadas,1);
});
test('mensagem inclui pagamento, endereço e número sem segredos de acesso',()=>{
  const pedido={numero:'12',dados:calcularRevisao(entrada(),[produto])};
  assert.match(resumoPedido(pedido),/Pedido #12/);assert.match(resumoPedido(pedido),/50,00/);
  assert.ok(linkPedido(pedido).startsWith('https://wa.me/5522981104103?text='));
  assert.ok(!linkPedido(pedido).includes(segredo));
  assert.match(resumoPedido(pedido,false),/Ainda não registrado/);
  assert.ok(!resumoPedido(pedido,false).includes('Registrado —'));
});
