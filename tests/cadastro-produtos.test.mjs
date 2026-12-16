import test from 'node:test';
import assert from 'node:assert/strict';
import { imagemProdutoValida,imagemPublicaProdutoValida,validarCadastroProduto } from '../src/scripts/regras-produtos.js';
import { validarOperacaoAdmin } from '../src/scripts/regras-administracao.js';
import { processarAdministracao } from '../server/administracao.js';
import { catalogoComercial } from '../server/pedidos.js';
import { prepararCatalogo } from '../src/scripts/catalogo-remoto.js';
const novo=()=>({acao:'salvar_produto',id:'',versao:null,nome:'Hambúrguer novo',descricao:'Descrição',categoria:'artesanais',imagem:'/src/assets/images/products/acai.webp',preco:1500,arquivado:false,chave:'12345678-1234-4234-8234-123456789abc'});
test('catálogo aceita imagens históricas dos prêmios sem ampliar a edição administrativa',()=>{
  assert.equal(imagemPublicaProdutoValida('/src/assets/images/rewards/reward-21.png'),true);
  assert.equal(imagemProdutoValida('/src/assets/images/rewards/reward-21.png'),false);
  for(const caminho of ['https://externo.test/reward-21.png','/src/assets/images/rewards/../products/a.png','/src/assets/images/rewards/reward-21.png?x=1']) assert.equal(imagemPublicaProdutoValida(caminho),false);
});
test('cadastro de produtos: valida criação e edição sem sobrescrever preço existente',()=>{
  const p=novo();assert.equal(validarOperacaoAdmin(p),p);
  assert.equal(validarCadastroProduto({...p,id:'produto',versao:1,preco:null}).preco,null);
  for(const extra of [{nome:''},{preco:0},{preco:1.5},{versao:0},{categoria:'promotions'},{arquivado:true},{descricao:'x'.repeat(2001)},{autor:'outro'},{chave:'invalida'}])assert.throws(()=>validarOperacaoAdmin({...p,...extra}));
  assert.throws(()=>validarCadastroProduto({...p,id:'produto',versao:1}));
});
test('cadastro de produtos: imagens admitem somente referências publicadas do próprio projeto',()=>{
  for(const p of ['','/src/assets/images/products/acai.webp','/src/assets/images/promotions/combo-1.png'])assert.equal(imagemProdutoValida(p),true);
  for(const p of ['https://externo.test/a.png','//externo.test/a.png','data:image/svg+xml,oi','javascript:alert(1)','/src/assets/images/products/../segredo.png','/src/assets/images/products/a.webp?x=1','/api/auth/sessao'])assert.equal(imagemProdutoValida(p),false);
});
test('cadastro de produtos: produto novo aparece na categoria pública sem configuração de imagem local',()=>{
  const p={id:'produto-novo',categoryId:'artesanais',name:'Novo',price:1000,available:true,imageUrl:'/src/assets/images/products/acai.webp',optionGroups:[]};
  assert.deepEqual(prepararCatalogo([p],['artesanais']),[p]);
  assert.deepEqual(catalogoComercial([p]),[{id:p.id,categoryId:p.categoryId,name:p.name,price:p.price,available:true,optionGroups:[]}]);
});
test('cadastro de produtos: sessão, autorização e conflito impedem confirmação indevida',async()=>{
  const op=novo();await assert.rejects(processarAdministracao(null,op),e=>e.status===401);
  for(const [codigo,status] of [['FORBIDDEN',403],['STALE_RECORD',409],['REQUEST_CHANGED',409],['PRODUCT_ARCHIVED',409]])await assert.rejects(processarAdministracao({id:'admin',confirmado:true},op,async()=>{throw new Error(codigo);}),e=>e.status===status);
});
