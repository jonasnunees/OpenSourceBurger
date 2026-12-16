import { validarCadastroProduto, imagemProdutoValida } from './regras-produtos.js';
import { precoEmCentavos } from './regras-administracao.js';
import { dinheiro } from './mensagem-pedido.js';
const $=s=>document.querySelector(s),form=$('[data-cadastro-produto-form]');
let produtos=[],categorias=[],atual=null;
export const produtoArquivado = id=>produtos.some(p=>p.id===id && p.arquivado);
export function limparCadastroProdutos(){produtos=[];categorias=[];atual=null;form.reset();$('[data-cadastro-produto-lista]').replaceChildren();form.elements.categoria.replaceChildren();$('[data-cadastro-produto-status]').textContent='';$('[data-cadastro-produto-busca]').value='';$('[data-cadastro-produto-previa]').hidden=true;}
function editar(p) {
  atual=p;form.reset();
  $('[data-cadastro-produto-arquivo]').hidden=!p;
  for(const k of ['nome','descricao','categoria','imagem'])form.elements[k].value=p?.[k] ?? (k==='categoria'?categorias[0]?.id ?? '':'');
  form.elements.arquivado.checked=p?.arquivado ?? false;
  $('[data-cadastro-produto-preco]').hidden=Boolean(p);form.elements.preco.required=!p;
  $('[data-cadastro-produto-titulo]').textContent=p?`Editar ${p.nome}`:'Cadastrar produto';previa();
}
function previa(){const img=$('[data-cadastro-produto-previa]'),v=form.elements.imagem.value;img.hidden=!v || !imagemProdutoValida(v);if(!img.hidden)img.src=v;}
function renderizar(){
  const lista=$('[data-cadastro-produto-lista]');lista.replaceChildren();
  const busca=$('[data-cadastro-produto-busca]').value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const filtrados=produtos.filter(p=>p.nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(busca));
  for(const p of filtrados){const artigo=document.createElement('article'),h=document.createElement('h3'),t=document.createElement('p'),b=document.createElement('button');
    h.textContent=p.nome;t.textContent=`${categorias.find(c=>c.id===p.categoria)?.nome ?? p.categoria} — ${p.arquivado?'Arquivado':p.disponivel?'Disponível':'Pausado'}`;
    b.type='button';b.textContent='Editar cadastro';b.setAttribute('aria-label',`Editar cadastro: ${p.nome}`);b.addEventListener('click',()=>{editar(p);form.elements.nome.focus();});artigo.append(h,t,b);lista.append(artigo);}
  $('[data-cadastro-produto-status]').textContent=`${filtrados.length} de ${produtos.length} produto(s) encontrado(s).`;
}
export function preencherCadastroProdutos(dados){
  produtos=dados.produtos;categorias=dados.categorias;form.elements.categoria.replaceChildren();
  for(const c of categorias){const option=document.createElement('option');option.value=c.id;option.textContent=c.nome;form.elements.categoria.append(option);}
  renderizar();editar(null);
}
export function iniciarCadastroProdutos(preparar){
  $('[data-cadastro-produto-busca]').addEventListener('input',renderizar);
  $('[data-cadastro-produto-novo]').addEventListener('click',()=>{editar(null);form.elements.nome.focus();});
  form.elements.imagem.addEventListener('input',previa);$('[data-cadastro-produto-previa]').addEventListener('error',()=>{$('[data-cadastro-produto-previa]').hidden=true;$('[data-cadastro-produto-status]').textContent='Imagem não encontrada. Confira se o arquivo está publicado no caminho informado.';});
  form.addEventListener('submit',e=>{
    e.preventDefault();
    try{
      const op={acao:'salvar_produto',id:atual?.id ?? '',versao:atual?.versao ?? null,nome:form.elements.nome.value.trim(),descricao:form.elements.descricao.value.trim(),categoria:form.elements.categoria.value,imagem:form.elements.imagem.value.trim(),preco:atual?null:precoEmCentavos(form.elements.preco.value),arquivado:atual?form.elements.arquivado.checked:false};
      validarCadastroProduto(op);
      preparar(op,`${atual?'Alterar':'Cadastrar'} ${op.nome}. Categoria: ${categorias.find(c=>c.id===op.categoria)?.nome}. Descrição: ${op.descricao || 'Sem descrição'}. Imagem: ${op.imagem || 'Sem imagem'}. ${atual?(op.arquivado?'Arquivar e impedir novas vendas.':'Manter ou restaurar cadastro; disponibilidade será mantida.'):`Preço inicial: ${dinheiro(op.preco)}. Novo produto será criado pausado.`} Pedidos registrados permanecem preservados.`);
    }catch(e){$('[data-cadastro-produto-status]').textContent=e.message;}
  });
}
