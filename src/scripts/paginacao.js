/** @file Recorte de listas sem alterar os registros originais. */
/** Separa o lote e informa se ainda existem registros.
 * @param {Array} itens Lista de origem.
 * @param {number} exibidos Quantidade já apresentada.
 * @param {number} tamanho Limite do lote.
 * @returns {{lote:Array,totalExibido:number,terminou:boolean}}
 * @throws {RangeError} Se os limites do lote forem inválidos.
 */
export function proximoLote(itens, exibidos, tamanho) {
  if (
    !Number.isSafeInteger(exibidos) ||
    exibidos < 0 ||
    !Number.isSafeInteger(tamanho) ||
    tamanho < 1
  ) {
    throw new RangeError("Informe limites inteiros válidos para a paginação.");
  }
  const lote = itens.slice(exibidos, exibidos + tamanho);
  const totalExibido = Math.min(itens.length, exibidos + lote.length);
  return { lote, totalExibido, terminou: totalExibido >= itens.length };
}
