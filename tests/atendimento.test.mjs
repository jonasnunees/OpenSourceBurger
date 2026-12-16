import test from 'node:test';
import assert from 'node:assert/strict';
import { validarAtendimento, atendimentoAberto } from '../src/scripts/regras-atendimento.js';
import { validarOperacaoAdmin } from '../src/scripts/regras-administracao.js';
import { criarRotaAtendimento } from '../api/atendimento.js';
import { processarPedido } from '../server/pedidos.js';
const agenda=()=>({aceitando:true,horarios:Array.from({length:7},(_,dia)=>({dia,ativo:dia!==1,abre:dia===1?null:'18:00',fecha:dia===1?null:'23:59'}))});
test('atendimento: pausa prevalece sobre agenda e retomada respeita dia e horário',()=>{
  const d=agenda();
  assert.equal(atendimentoAberto(d,new Date('2026-12-16T21:00:00Z')),true);
  d.aceitando=false; assert.equal(atendimentoAberto(d,new Date('2026-12-16T21:00:00Z')),false);
  d.aceitando=true; assert.equal(atendimentoAberto(d,new Date('2026-12-16T20:59:59Z')),false);
  assert.equal(atendimentoAberto(d,new Date('2026-12-14T21:00:00Z')),false);
});
test('atendimento: exige sete dias ordenados, minutos válidos e intervalo no mesmo dia',()=>{
  for(const mudar of [d=>d.horarios.pop(),d=>d.horarios.reverse(),d=>d.horarios[0].abre='24:00',d=>d.horarios[0].fecha='18:00',d=>d.horarios[0].fecha='03:00',d=>d.horarios[1].abre='18:00',d=>d.aceitando='true']) {
    const d=agenda();mudar(d);assert.throws(()=>validarAtendimento(d));
  }
  const op={acao:'salvar_atendimento',...agenda(),versao:0,chave:'12345678-1234-4234-8234-123456789abc'};
  assert.equal(validarOperacaoAdmin(op),op);
  for(const extra of [{versao:-1},{chave:'invalida'},{autor:'outro'}]) assert.throws(()=>validarOperacaoAdmin({...op,...extra}));
});
test('atendimento: API pública não interpreta falha como aberta ou fechada',async()=>{
  for(const falha of [false,true]) {
    const headers={}; let body;
    const res={setHeader(k,v){headers[k]=v;},end(v){body=JSON.parse(v);}};
    await criarRotaAtendimento(async()=>{if(falha)throw new Error('segredo interno');return {...agenda(),aberta:false};})({method:'GET'},res);
    assert.equal(headers['Cache-Control'],'no-store');
    if(falha) {assert.equal(res.statusCode,503);assert.equal(body.aberta,undefined);assert.ok(!JSON.stringify(body).includes('segredo'));}
    else assert.equal(body.aberta,false);
  }
});
test('atendimento: pausa e indisponibilidade bloqueiam revisão antes de consultar produtos',async()=>{
  let consultou=false;
  const deps={atendimento:async()=>({aberta:false}),produtos:async()=>{consultou=true;return [];}};
  await assert.rejects(processarPedido({acao:'revisar'},null,{},deps),e=>e.status===409);
  await assert.rejects(processarPedido({acao:'revisar'},null,{}, {...deps,atendimento:async()=>{throw new Error('rede');}}),/rede/);
  assert.equal(consultou,false);
});
