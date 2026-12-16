import test from 'node:test';
import assert from 'node:assert/strict';
import { validarOperacaoAdmin } from '../src/scripts/regras-administracao.js';
import { processarAdministracao } from '../server/administracao.js';
const op={acao:'suspender_cupom',codigo:'CAMPANHA26',versao:0,suspensa:true,chave:'12345678-1234-4234-8234-123456789abc'};
test('suspensão de cupons: valida código, versão, situação e tentativa',()=>{
 assert.equal(validarOperacaoAdmin(op),op);
 for(const extra of [{codigo:'x'},{versao:-1},{versao:1.2},{suspensa:'true'},{chave:'invalida'},{autor:'outro'}])assert.throws(()=>validarOperacaoAdmin({...op,...extra}));
});
test('suspensão de cupons: impede sessão ausente, falta de permissão e gravação desatualizada',async()=>{
 await assert.rejects(processarAdministracao(null,op),e=>e.status===401);
 for(const [codigo,status] of [['FORBIDDEN',403],['STALE_RECORD',409],['REQUEST_CHANGED',409]])await assert.rejects(processarAdministracao({id:'admin',confirmado:true},op,async()=>{throw new Error(codigo);}),e=>e.status===status);
});
