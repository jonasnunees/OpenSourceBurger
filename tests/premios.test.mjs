import test from 'node:test';
import assert from 'node:assert/strict';
import { validarOperacaoAdmin } from '../src/scripts/regras-administracao.js';
import { prepararResgate } from '../src/scripts/regras-resgate.js';
import { priceRewards } from '../src/scripts/regras-de-fidelidade.js';
import { criarRotaPremios } from '../api/premios.js';
const op={acao:'salvar_premio',id:'reward-1',versao:0,ativo:true,nome:'Produto real',quantidade:1,produtos:['produto'],opcao:'',chave:'12345678-1234-4234-8234-123456789abc'};
test('prêmios: valida vínculo, quantidade, situação e versão, sem aceitar custo manual',()=>{
 assert.equal(validarOperacaoAdmin(op),op);
 for(const extra of [{produtos:[]},{produtos:['produto','produto']},{quantidade:0},{quantidade:1.5},{versao:-1},{pontos:1},{ativo:'true'},{chave:'invalida'}])assert.throws(()=>validarOperacaoAdmin({...op,...extra}));
 assert.equal(validarOperacaoAdmin({...op,ativo:false,produtos:[]}).ativo,false);
});
test('prêmios: cálculo usa maior preço real e resgate consulta definições fornecidas pelo servidor',()=>{
 const defs=[{id:'novo',name:'Prêmio real',quantity:2,productIds:['produto','outro']}];
 const produtos=[{id:'produto',name:'Produto',price:1000,available:true,optionGroups:[]},{id:'outro',name:'Outro',price:1500,available:true,optionGroups:[]}];
 assert.equal(priceRewards(defs,produtos)[0].requiredPoints,300);
 assert.equal(prepararResgate({id:'novo',productId:'produto',selections:{}},produtos,defs).pontos,300);
 assert.throws(()=>prepararResgate({id:'novo',productId:'produto',selections:{}},produtos,[]),/indisponível/);
});
test('prêmios: consulta pública diferencia falha de catálogo vazio e recusa escrita',async()=>{
 for(const modo of ['vazio','falha','escrita']){let dados,consultas=0;const headers={};const res={setHeader(k,v){headers[k]=v;},end(v){dados=JSON.parse(v);}};
 await criarRotaPremios(async()=>{consultas++;if(modo==='falha')throw new Error('segredo');return [];})({method:modo==='escrita'?'POST':'GET'},res);
 assert.equal(headers['Cache-Control'],'no-store');
 if(modo==='vazio')assert.deepEqual(dados,{dados:[]});
 if(modo==='falha'){assert.equal(res.statusCode,503);assert.equal(dados.dados,undefined);assert.ok(!JSON.stringify(dados).includes('segredo'));}
 if(modo==='escrita'){assert.equal(res.statusCode,405);assert.equal(consultas,0);}
 }
});
