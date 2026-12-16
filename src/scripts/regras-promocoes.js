import { imagemProdutoValida } from './regras-produtos.js';
export function validarPromocao(p){
 if(!p || typeof p.id!=='string' || !p.id || p.id==='promo_5' || p.id.length>200 || !Number.isSafeInteger(p.versao) || p.versao<0 || typeof p.titulo!=='string' || !p.titulo.trim() || p.titulo.length>150 || typeof p.descricao!=='string' || p.descricao.length>2000 || !imagemProdutoValida(p.imagem) || !Number.isSafeInteger(p.preco) || p.preco<1 || p.preco>2147483647 || typeof p.disponivel!=='boolean' || !Array.isArray(p.modalidades) || !p.modalidades.length || p.modalidades.length>2 || new Set(p.modalidades).size!==p.modalidades.length || p.modalidades.some(m=>!['entrega','retirada'].includes(m)))throw new Error('Confira os dados da promoção e selecione entrega ou retirada.');
 return p;
}
export const condicaoPromocao = modalidades=>modalidades?.length===2?'Entrega e retirada':modalidades?.[0]==='entrega'?'Somente entrega':'Somente retirada';
