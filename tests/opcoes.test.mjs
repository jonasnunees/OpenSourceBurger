import test from 'node:test';
import assert from 'node:assert/strict';
import { validarGrupoOpcoes } from '../src/scripts/regras-opcoes.js';
import { validarOperacaoAdmin } from '../src/scripts/regras-administracao.js';
import { prepareItem } from '../src/scripts/regras-cardapio.js';
import { processarAdministracao } from '../server/administracao.js';
const grupo=()=>({id:'extras',name:'Adicionais',minSelections:0,maxSelections:2,options:[{id:'queijo',name:'Queijo',price:200,available:true,exclusive:false},{id:'ovo',name:'Ovo',price:0,available:true,exclusive:false}]});
const chave='12345678-1234-4234-8234-123456789abc';
test('opções: adiciona preços em centavos, mantém escolhas gratuitas e recusa opção pausada',()=>{
  const g=grupo(),p={id:'burger',price:1000,available:true,optionGroups:[g]};
  validarGrupoOpcoes(g);
  assert.equal(prepareItem(p,{extras:['queijo','ovo']}).price,1200);
  assert.equal(prepareItem(p,{}).price,1000);
  g.options[0].available=false;
  assert.throws(()=>prepareItem(p,{extras:['queijo']}),/indisponível/);
});
test('opções: recusa limites impossíveis, duplicados e mudança inválida de preço',()=>{
  for(const alterar of [g=>g.maxSelections=-1,g=>g.minSelections=3,g=>g.options[0].price=-1,g=>g.options[0].price=1.5,g=>g.options[0].price=2147483648,g=>g.options[0].name='',g=>g.options[1].id='queijo',g=>g.options[0].available='true',g=>{g.minSelections=2;g.options.forEach(o=>o.exclusive=true);},g=>{g.minSelections=2;g.options[1].available=false;}]) {
    const g=grupo();alterar(g);assert.throws(()=>validarGrupoOpcoes(g));
  }
});
test('opções: variante exige uma escolha e preço positivo; adicional pode ser opcional e gratuito',()=>{
  const g=grupo();g.replacesBasePrice=true;g.minSelections=1;g.maxSelections=1;g.options[1].price=500;
  assert.equal(validarGrupoOpcoes(g),g);
  for(const extra of [{minSelections:0},{maxSelections:2}])assert.throws(()=>validarGrupoOpcoes({...g,...extra}));
  g.options[0].price=0;assert.throws(()=>validarGrupoOpcoes(g));
  assert.equal(validarGrupoOpcoes(grupo()).options[1].price,0);
});
test('opções: servidor valida versão e sessão e traduz conflito sem confirmar gravação',async()=>{
  const op={acao:'salvar_opcoes',id:'burger',versao:0,grupo:grupo(),chave};
  assert.equal(validarOperacaoAdmin(op),op);
  for(const extra of [{versao:-1},{autor:'outro'},{chave:'invalida'},{id:''}])assert.throws(()=>validarOperacaoAdmin({...op,...extra}));
  await assert.rejects(processarAdministracao(null,op),e=>e.status===401);
  for(const [codigo,status] of [['FORBIDDEN',403],['STALE_RECORD',409],['REQUEST_CHANGED',409]]) {
    await assert.rejects(processarAdministracao({id:'admin',confirmado:true},op,async()=>{throw new Error(codigo);}),e=>e.status===status);
  }
});
