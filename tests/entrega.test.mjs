import test from 'node:test';
import assert from 'node:assert/strict';
import { taxaEmCentavos,validarArea,encontrarArea } from '../src/scripts/regras-entrega.js';
import { validarOperacaoAdmin } from '../src/scripts/regras-administracao.js';
import { criarRotaEntrega } from '../api/entrega.js';
import { processarPedido } from '../server/pedidos.js';
import { validarEndereco } from '../src/scripts/regras-enderecos.js';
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

test('entrega com conta exige endereço próprio e conferência no registro; retirada dispensa consulta',async()=>{
  const usuario={id:'cliente',confirmado:true};
  const enderecoId='12345678-1234-4234-8234-123456789abc';
  const endereco={destinatario:'Ana Silva',cep:'28940000',rua:'Rua A',numero:'1',bairro:'Baleia',cidade:area.cidade,uf:'RJ'};
  const entrada={identificacao:'conta',nome:'Ana Silva',telefone:'22999998888',modalidade:'entrega',endereco,enderecoId,
    itens:[{productId:'burger',quantity:1,selections:{},notes:''}],pagamento:{forma:'pix'},observacoes:''};
  const {dados}=validarEndereco({...endereco,padrao:true});
  let lista=[{id:enderecoId,data:dados,is_primary:true}];
  let consultas=0;
  const deps={aberta:()=>true,areas:async()=>[area],banco:async()=>null,
    produtos:async()=>[{id:'burger',name:'Burger',price:1000,optionGroups:[],available:true}],
    enderecos:async(dono,acao)=>{ consultas++; assert.equal(dono,usuario); assert.equal(acao,'enderecos'); return lista; }};
  const config={segredo:'a'.repeat(64)};
  const revisar=dados=>processarPedido({acao:'revisar',entrada:{...entrada,...dados}},usuario,config,deps);
  await assert.rejects(revisar({enderecoId:undefined}),{status:400});
  await assert.rejects(revisar({enderecoId:'22345678-1234-4234-8234-123456789abc'}),{status:409});
  const resultado=await revisar({});
  assert.deepEqual(resultado.dados.endereco,dados);
  const registrar={acao:'registrar',entrada,revisao:resultado.revisao,chave:enderecoId,segredo:'c'.repeat(64)};
  lista=[{id:enderecoId,data:{...dados,number:'2'}}];
  await assert.rejects(processarPedido(registrar,usuario,config,deps),{status:409});
  lista=[];
  await assert.rejects(revisar({}),{status:409});
  const antes=consultas;
  assert.equal((await revisar({modalidade:'retirada',enderecoId:undefined,endereco:undefined})).dados.taxa,0);
  assert.equal(consultas,antes);
});
