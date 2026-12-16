import test from 'node:test';
import assert from 'node:assert/strict';
import { criarHandlerCadastro } from '../server/cadastro.js';
import { calculateLoyaltyPoints } from '../src/scripts/regras-de-fidelidade.js';
const user={id:'dono-real',email:'pontos@example.invalid',emailVerified:true};
async function consultar({usuario=user,falha=false,url='/api/auth/pontos',method='GET'}={}) {
 let chamadas=0, texto; const headers={};
 const handler=criarHandlerCadastro({configuracao:()=>({origem:'https://burger.example',segredo:'c'.repeat(64)}),migracao:async()=>{},limitar:async()=>true,
 provedor:async()=>({ok:true,cookies:[],corpo:usuario ? {user:usuario,session:{userId:usuario.id,createdAt:new Date(Date.now()-1000).toISOString(),expiresAt:new Date(Date.now()+3600000).toISOString()}}:null}),
 pontos:async(u)=>{chamadas++;assert.equal(u.id,user.id);if(falha)throw new Error('segredo interno');return {saldo:'0'};}});
 const res={setHeader(k,v){headers[k]=v;},end(v){texto=v;}};
 await handler({url,method,headers:{}},res);
 return {status:res.statusCode,body:JSON.parse(texto),chamadas,headers};
}
test('pontos: sessão confirmada consulta saldo oficial zero sem cache',async()=>{const r=await consultar();assert.equal(r.status,200);assert.deepEqual(r.body.resultado,{saldo:'0'});assert.equal(r.headers['Cache-Control'],'no-store');assert.equal(r.chamadas,1);});
test('pontos: visitante e email pendente não consultam banco',async()=>{for(const usuario of [null,{...user,emailVerified:false}]){const r=await consultar({usuario});assert.ok([401,403].includes(r.status));assert.equal(r.chamadas,0);}});
test('pontos: falha não vira saldo zero nem expõe erro interno',async()=>{const r=await consultar({falha:true});assert.equal(r.status,503);assert.ok(!JSON.stringify(r.body).includes('segredo interno'));assert.equal(r.body.resultado,undefined);});
test('pontos: identidade pela URL e método de escrita recusados',async()=>{assert.equal((await consultar({url:'/api/auth/pontos?dono=outra'})).status,404);assert.equal((await consultar({method:'POST'})).status,405);});
test('pontos: fronteiras monetárias e base líquida aprovada',()=>{for(const [valor,pontos] of [[0,0],[150,0],[151,1],[250,1],[350,1],[351,2],[3951,20]])assert.equal(calculateLoyaltyPoints(valor),pontos);});
