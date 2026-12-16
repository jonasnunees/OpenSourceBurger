import test from 'node:test';
import assert from 'node:assert/strict';
import { prepararResgate } from '../src/scripts/regras-resgate.js';
import { processarPedido } from '../server/pedidos.js';
import { rewardDefinitions } from '../src/config/fidelidade.js';
const produto={id:'cheese-burguer-artesanal',name:'Cheese',price:1490,available:true,optionGroups:[]};
const resgate={id:'reward-38',productId:produto.id,selections:{}};
const usuario={id:'conta',confirmado:true};
const entrada={identificacao:'conta',nome:'Ana Silva',telefone:'22999998888',modalidade:'retirada',itens:[],pagamento:{forma:'pix'},observacoes:'',resgate};
const config={segredo:'a'.repeat(64)};
const deps={aberta:()=>true,premios:async()=>rewardDefinitions,produtos:async()=>[produto],pontos:async()=>({saldo:'1000'}),banco:async()=>null};
test('resgate recalcula custo, não aceita prêmio fictício, produto trocado ou indisponível',()=>{
  assert.equal(prepararResgate({...resgate,pontos:1},[produto]).pontos,150);
  assert.throws(()=>prepararResgate({...resgate,id:'reward-1'},[produto]),/indisponível/);
  assert.throws(()=>prepararResgate({...resgate,productId:'outro'},[produto]),/variante/);
  assert.throws(()=>prepararResgate(resgate,[{...produto,available:false}]),/indisponível/);
});
test('prêmio sozinho exige conta confirmada, saldo e não combina cupom',async()=>{
  const r=await processarPedido({acao:'revisar',entrada},usuario,config,deps);
  assert.equal(r.dados.total,0); assert.equal(r.dados.resgate.pontos,150);
  await assert.rejects(processarPedido({acao:'revisar',entrada}, {...usuario,confirmado:false},config,deps),/confirmada/);
  await assert.rejects(processarPedido({acao:'revisar',entrada},usuario,config,{...deps,pontos:async()=>({saldo:'149'})}),/insuficiente/);
  await assert.rejects(processarPedido({acao:'revisar',entrada:{...entrada,cupom:'TESTE'}},usuario,config,deps),/combinado/);
});
test('mudança de custo para cima ou para baixo exige revisão antes de débito',async()=>{
  const r=await processarPedido({acao:'revisar',entrada},usuario,config,deps);
  const corpo={acao:'registrar',entrada,chave:'12345678-1234-4234-8234-123456789abc',segredo:'b'.repeat(64),revisao:r.revisao};
  for(const price of [1000,2000]) await assert.rejects(processarPedido(corpo,usuario,config,{...deps,produtos:async()=>[{...produto,price}]}),/mudaram/);
});
test('opções pagas são recusadas e opções gratuitas respeitam limites do produto',()=>{
  const p={...produto,optionGroups:[{id:'extras',name:'Extras',minSelections:0,maxSelections:1,options:[{id:'bacon',name:'Bacon',price:200,available:true}]}]};
  assert.throws(()=>prepararResgate({...resgate,selections:{extras:['bacon']}},[p]),/Adicionais pagos/);
  assert.equal(prepararResgate(resgate,[p]).pontos,150);
});
test('nova tentativa de resgate registrado recupera resultado mesmo sem saldo ou catálogo',async()=>{
  const pedido={numero:'17',dados:{resgate:{pontos:150}}};
  let consultas=0;
  const resultado=await processarPedido({acao:'registrar',entrada,chave:'12345678-1234-4234-8234-123456789abc',segredo:'b'.repeat(64)},usuario,config,{
    banco:async()=>{consultas++;return pedido;},
    produtos:async()=>{throw new Error('não deve consultar catálogo');},
    pontos:async()=>{throw new Error('não deve debitar de novo');},
  });
  assert.equal(resultado.pedido,pedido);assert.equal(consultas,2);
});
