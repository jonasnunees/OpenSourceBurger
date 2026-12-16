// Aceita somente imagens locais publicadas; não amplia a política de conteúdo do site.
export function imagemProdutoValida(valor) {
  return typeof valor==='string' && (valor==='' || /^\/src\/assets\/images\/(products|promotions)\/[a-zA-Z0-9_-]+\.(webp|png|jpg|jpeg|svg)$/.test(valor));
}
// Imagens históricas compartilhadas com prêmios também compõem o catálogo.
// A edição administrativa mantém sua validação própria, mais restrita.
export function imagemPublicaProdutoValida(valor) {
  return imagemProdutoValida(valor) || (typeof valor === 'string' &&
    /^\/src\/assets\/images\/rewards\/reward-[0-9]+\.png$/.test(valor));
}
export function validarCadastroProduto(p) {
  if(!p || typeof p.id!=='string' || p.id.length>200 || typeof p.nome!=='string' || !p.nome.trim() || p.nome.length>150 ||
    typeof p.descricao!=='string' || p.descricao.length>2000 || typeof p.categoria!=='string' || !p.categoria || p.categoria.length>100 || p.categoria==='promotions' ||
    !imagemProdutoValida(p.imagem) || typeof p.arquivado!=='boolean') throw new Error('Confira nome, descrição, categoria e referência da imagem.');
  if(p.id==='') {
    if(p.versao!==null || p.arquivado || !Number.isSafeInteger(p.preco) || p.preco<1 || p.preco>2147483647) throw new Error('Informe um preço inicial válido.');
  } else if(!Number.isSafeInteger(p.versao) || p.versao<0 || p.preco!==null) throw new Error('Atualize o produto antes de editar. Preços existentes são alterados na gestão de preços.');
  return p;
}
