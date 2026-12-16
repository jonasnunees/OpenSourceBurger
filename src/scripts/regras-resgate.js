import { rewardDefinitions } from '../config/fidelidade.js';
import { priceRewards } from './regras-de-fidelidade.js';
import { prepareItem } from './regras-cardapio.js';

// Compartilha as escolhas permitidas; saldo e efetivação pertencem ao servidor.
export function variantesPremio(definicao, produtos) {
  if (!definicao?.productIds?.length || definicao.demoPrice) return [];
  return produtos.filter(p => definicao.productIds.includes(p.id) && p.available !== false);
}

export function prepararResgate(entrada, produtos, definicoes=rewardDefinitions) {
  const falhar = mensagem => { throw Object.assign(new Error(mensagem), { status: 409 }); };
  const definicao = definicoes.find(r => r.id === entrada?.id);
  if (!definicao || !variantesPremio(definicao, produtos).length) falhar('Prêmio indisponível para resgate.');
  const premio = priceRewards([definicao], produtos)[0];
  if (!premio.available) falhar('Prêmio indisponível. Atualize o catálogo.');
  const produto = variantesPremio(definicao, produtos).find(p => p.id === entrada.productId);
  if (!produto) falhar('Escolha uma variante disponível do prêmio.');
  let item;
  try { item = prepareItem(produto, entrada.selections); }
  catch (erro) { falhar(erro.message); }
  for (const grupo of produto.optionGroups) {
    const escolhidas = item.selections[grupo.id] || [];
    if (grupo.replacesBasePrice) {
      if (!definicao.optionId || escolhidas.length !== 1 || escolhidas[0] !== definicao.optionId) falhar('Escolha somente a opção incluída no prêmio.');
    } else if (grupo.options.some(o => escolhidas.includes(o.id) && o.price > 0)) falhar('Adicionais pagos não estão incluídos no prêmio.');
  }
  if (definicao.optionId && !Object.values(item.selections).some(ids => ids.includes(definicao.optionId))) falhar('Escolha a opção incluída no prêmio.');
  return { id: definicao.id, nome: definicao.name, pontos: premio.requiredPoints, quantity: definicao.quantity,
    productId: produto.id, produto: produto.name, selections: item.selections, description: item.description };
}
