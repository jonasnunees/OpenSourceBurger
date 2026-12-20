/** @file Resumo do pedido e mensagem para o WhatsApp. */
import { dinheiro } from "./formatacao.js";
import { whatsappPhone } from '../config/estabelecimento.js';
import { situacaoRegistrado } from './regras-finalizacao.js';
import { situacoesPedido } from './regras-administracao.js';

export { dinheiro };

/**
 * A mensagem sempre parte do comprovante retornado pelo servidor, nunca dos preços do navegador.
 * @param {Object} pedido Dados da revisão ou comprovante.
 * @param {boolean} [registrado] Indica registro confirmado.
 * @returns {string} Resumo com quebras de linha.
 */
export function resumoPedido(pedido, registrado = true) {
  const d = pedido.dados;
  const situacao = pedido.situacao && pedido.situacao !== 'registrado' ? situacoesPedido[pedido.situacao] : situacaoRegistrado;
  const linhas = [registrado ? `Pedido #${pedido.numero}` : 'Revisão do pedido', registrado ? situacao : 'Ainda não registrado', '', `Cliente: ${d.nome}`, `WhatsApp: ${d.telefone}`, `Modalidade: ${d.modalidade}`];
  if (d.endereco) {
    const e = d.endereco;
    linhas.push(`Destinatário: ${e.recipient}`, '', `${e.street}, ${e.number} — ${e.neighborhood}, ${e.city}/${e.state}, CEP ${e.postalCode}`, `Complemento: ${e.complement || '—'}`, `Referência: ${e.reference || '—'}`);
  }
  for (const i of d.itens) {
    linhas.push('', `${i.quantity} × ${i.nome} (${dinheiro(i.price)} cada): ${dinheiro(i.price * i.quantity)}`);
    const opcoes = i.variants?.join(', ') ?? i.description;
    if (opcoes) linhas.push(`Opções: ${opcoes}`);
    if (i.addOns?.length) {
      linhas.push('', 'Adicionais:');
      for (const adicional of i.addOns) {
        linhas.push(`- ${adicional.name} (${dinheiro(adicional.price)}${i.quantity > 1 ? ' por unidade' : ''})`);
      }
    }
    if (i.notes) linhas.push(`Observação: ${i.notes}`);
  }
  if (d.resgate) {
    linhas.push('', `Prêmio: ${d.resgate.nome} - ${d.resgate.produto}`);
    if (d.resgate.description) linhas.push(d.resgate.description);
    linhas.push(`${d.resgate.pontos} pontos ${registrado ? 'utilizados' : 'a utilizar'}`);
    if (pedido.situacao === 'cancelado') linhas.push('Pontos do resgate devolvidos.');
  }
  linhas.push('', `Subtotal: ${dinheiro(d.subtotal)}`);
  if (d.cupom) linhas.push(`Cupom ${d.cupom.codigo}: desconto de ${dinheiro(d.cupom.desconto)}`);
  linhas.push(`Taxa: ${dinheiro(d.taxa)}`, `Total: ${dinheiro(d.total)}`, '', `Pagamento no recebimento/retirada: ${d.pagamento.forma}${d.pagamento.bandeira ? ' / ' + d.pagamento.bandeira : ''}`);
  if (d.pagamento.forma === 'dinheiro') linhas.push(d.pagamento.precisaTroco ? `Troco para ${dinheiro(d.pagamento.trocoPara)}` : 'Não precisa de troco');
  if (d.observacoes) linhas.push('', `Observações do pedido: ${d.observacoes}`);
  if (registrado) {
    if (!d.observacoes) linhas.push('');
    linhas.push('Olá! Gostaria de confirmar o atendimento deste pedido.');
  }
  return linhas.join('\n');
}
/**
 * @param {Object} pedido Dados da revisão ou comprovante.
 * @returns {string} URL com a mensagem codificada.
 */
export const linkPedido = pedido => `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(resumoPedido(pedido))}`;
