// Calcula o próximo lote sem depender da tela nem limitar o tamanho do catálogo.
export function proximoLote(itens, exibidos, tamanho) {
  if (!Number.isSafeInteger(exibidos) || exibidos < 0 || !Number.isSafeInteger(tamanho) || tamanho < 1) {
    throw new RangeError("Informe limites inteiros válidos para a paginação.");
  }
  const lote = itens.slice(exibidos, exibidos + tamanho);
  const totalExibido = Math.min(itens.length, exibidos + lote.length);
  return { lote, totalExibido, terminou: totalExibido >= itens.length };
}
