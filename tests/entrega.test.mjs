import test from 'node:test';
import assert from 'node:assert/strict';
import { taxaEmCentavos,validarArea,encontrarArea } from '../src/scripts/regras-entrega.js';
import { validarOperacaoAdmin } from '../src/scripts/regras-administracao.js';
import { criarRotaEntrega } from '../api/entrega.js';
import { processarPedido } from '../server/pedidos.js';
const area={id:'baleia',versao:0,bairro:'Baleia',cidade:'São Pedro da Aldeia',uf:'RJ',taxa:300,disponivel:true};
test('entrega: valores em centavos exatos, incluindo entrega gratuita',()=>{
  for(const [v,c] of [['0',0],['0,00',0],['3,5',350],['10.01',1001],['21474836,47',2147483647]]) assert.equal(taxaEmCentavos(v),c);
  for(const v of ['-1','3,555','1e3','21474836,48','']) assert.throws(()=>taxaEmCentavos(v));
  for(const extra of [{taxa:-1},{taxa:1.5},{uf:'XX'},{cidade:''},{disponivel:'true'}]) assert.throws(()=>validarArea({...area,...extra}));
});
test('entrega: valida criação e edição sem aceitar proprietário ou versão inválida',()=>{
  const {versao:_,...base}=area;
  const op={acao:'salvar_area',...base,versao:0,chave:'12345678-1234-4234-8234-123456789abc'};
  assert.equal(validarOperacaoAdmin(op),op);
  assert.equal(validarOperacaoAdmin({...op,id:'',versao:null}).id,'');
  for(const extra of [{versao:-1},{id:'',versao:0},{autor:'outro'},{chave:'invalida'}]) assert.throws(()=>validarOperacaoAdmin({...op,...extra}));
});
test('entrega: corresponde bairro e cidade sem acentos ou espaços duplicados e recusa área suspensa',()=>{
  const endereco={neighborhood:' BALEIA ',city:'sao  pedro da aldeia',state:'RJ'};
  assert.equal(encontrarArea([area],endereco),area);
  assert.equal(encontrarArea([{...area,disponivel:false}],endereco),undefined);
  assert.equal(encontrarArea([area],{...endereco,state:'SP'}),undefined);
});
test('entrega: API diferencia falha de lista vazia e recusa escrita',async()=>{
  for(const modo of ['vazio','falha','escrita']) {
    let dados;let consultas=0;const headers={};const res={setHeader(k,v){headers[k]=v;},end(v){dados=JSON.parse(v);}};
    await criarRotaEntrega(async()=>{consultas++;if(modo==='falha')throw new Error('segredo');return [];})({method:modo==='escrita'?'POST':'GET'},res);
    assert.equal(headers['Cache-Control'],'no-store');
    if(modo==='vazio')assert.deepEqual(dados,{dados:[]});
    if(modo==='falha'){assert.equal(res.statusCode,503);assert.equal(dados.dados,undefined);assert.ok(!JSON.stringify(dados).includes('segredo'));}
    if(modo==='escrita'){assert.equal(res.statusCode,405);assert.equal(consultas,0);}
  }
});
test('entrega: mudança de taxa exige nova revisão e suspensão impede registro',async()=>{
  const produto={id:'burger',name:'Burger',price:1000,optionGroups:[],available:true};
  const entrada={identificacao:'visitante',nome:'Ana Silva',telefone:'22999998888',modalidade:'entrega',endereco:{destinatario:'Ana Silva',cep:'28940000',rua:'Rua A',numero:'1',complemento:'',bairro:'Baleia',cidade:'São Pedro da Aldeia',uf:'RJ',referencia:''},itens:[{productId:'burger',quantity:1,selections:{},notes:''}],pagamento:{forma:'pix'},observacoes:''};
  const deps={aberta:()=>true,produtos:async()=>[produto],areas:async()=>[area],banco:async()=>null};
  const config={segredo:'a'.repeat(64)};
  const revisao=await processarPedido({acao:'revisar',entrada},null,config,deps);
  assert.equal(revisao.dados.taxa,300);
  const pedido={acao:'registrar',entrada,revisao:revisao.revisao,chave:'12345678-1234-4234-8234-123456789abc',segredo:'c'.repeat(64)};
  await assert.rejects(processarPedido(pedido,null,config,{...deps,areas:async()=>[{...area,taxa:400}]}),/mudaram/);
  await assert.rejects(processarPedido(pedido,null,config,{...deps,areas:async()=>[{...area,disponivel:false}]}),/fora da área/);
  await assert.rejects(processarPedido(pedido,null,config,{...deps,areas:async()=>{throw new Error('rede');}}),/rede/);
});
