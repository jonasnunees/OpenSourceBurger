import test from 'node:test';
import assert from 'node:assert/strict';
import { validarPromocao,condicaoPromocao } from '../src/scripts/regras-promocoes.js';
import { validarOperacaoAdmin } from '../src/scripts/regras-administracao.js';
import { calcularRevisao } from '../src/scripts/regras-finalizacao.js';
import { processarAdministracao } from '../server/administracao.js';
const oferta=()=>({acao:'salvar_promocao',id:'promo_2',versao:0,titulo:'Combo',descricao:'Hambúrguer e batata',imagem:'',preco:3500,disponivel:true,modalidades:['retirada'],chave:'12345678-1234-4234-8234-123456789abc'});
test('promoções: exige preço positivo e modalidades válidas sem duplicação',()=>{
 const p=oferta();assert.equal(validarOperacaoAdmin(p),p);
 for(const extra of [{preco:0},{preco:1.2},{titulo:''},{modalidades:[]},{modalidades:['retirada','retirada']},{modalidades:['delivery']},{imagem:'https://externo.test/a.png'},{id:'promo_5'},{versao:-1},{autor:'outro'}])assert.throws(()=>validarOperacaoAdmin({...p,...extra}));
 assert.equal(condicaoPromocao(['entrega']),'Somente entrega');assert.equal(condicaoPromocao(['retirada']),'Somente retirada');assert.equal(condicaoPromocao(['entrega','retirada']),'Entrega e retirada');
});
test('promoções: revisão aplica preço atual e preserva descrição e modalidades no pedido',()=>{
 const p={id:'promo_2',categoryId:'promotions',name:'Combo',description:'Itens incluídos',price:3500,available:true,optionGroups:[],modalidades:['retirada']};
 const e={identificacao:'visitante',nome:'Ana Silva',telefone:'22999998888',modalidade:'retirada',itens:[{productId:p.id,quantity:1,selections:{},notes:''}],pagamento:{forma:'pix'},observacoes:''};
 const r=calcularRevisao(e,[p]);assert.equal(r.total,3500);assert.deepEqual(r.itens[0].promocao,{descricao:p.description,modalidades:['retirada']});
 assert.throws(()=>calcularRevisao(e,[{...p,modalidades:['entrega']}]),/modalidade/);
 assert.throws(()=>calcularRevisao(e,[{...p,available:false}]),/indisponível/);
});
test('promoções: servidor exige sessão e traduz conflitos sem confirmação fictícia',async()=>{
 const op=oferta();await assert.rejects(processarAdministracao(null,op),e=>e.status===401);
 for(const [codigo,status] of [['FORBIDDEN',403],['STALE_RECORD',409],['REQUEST_CHANGED',409]])await assert.rejects(processarAdministracao({id:'admin',confirmado:true},op,async()=>{throw new Error(codigo);}),e=>e.status===status);
});
