/**
 * Monta a mensagem de segunda confirmação com os dados do comprovante registrado na loja.
 * O link apenas prepara a conversa; o cliente confirma o envio dentro do WhatsApp.
 */
import type { OrderReceipt } from '../../services/checkout-service';
import { formatCurrency } from '../../utils/format-currency';
import { money } from '../../utils/money';

const payments = {
  cash: 'Dinheiro',
  pix: 'Pix',
  'credit-card': 'Crédito',
  'debit-card': 'Débito',
  'at-store': 'No estabelecimento',
};

export function orderWhatsAppUrl(phone: string, receipt: OrderReceipt) {
  const digits = phone.replace(/\D/g, '');
  // Telefones nacionais têm 10 ou 11 dígitos, inclusive quando o DDD começa com 55.
  const internationalPhone = digits.length <= 11 ? `55${digits}` : digits;
  const address = receipt.address_snapshot;
  const lines = [
    `*Confirmação do pedido ${receipt.code}*`,
    'Olá! Quero confirmar meu pedido com a loja. Podem confirmar o recebimento e a previsão de atendimento?',
    '',
    `*Cliente:* ${receipt.customer_name}`,
    `*Data:* ${new Date(receipt.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
    `*Modalidade:* ${receipt.fulfillment === 'delivery' ? 'Entrega em domicílio' : receipt.fulfillment === 'pickup' ? 'Retirar no local' : 'Consumir no local'}`,
    '',
    '*Itens do pedido*',
  ];
  for (const item of receipt.data.items) {
    lines.push(
      `${item.quantity} × ${item.name} — ${formatCurrency(money(item.unitPrice * item.quantity))}`,
    );
    if (item.selections.length)
      lines.push(`  Opções: ${item.selections.map((option) => option.name).join(', ')}`);
    if (item.notes) lines.push(`  Observações: ${item.notes}`);
  }
  if (receipt.data.reward)
    lines.push(
      `Prêmio: ${receipt.data.reward.name} (${receipt.data.reward.requiredPoints} pontos)`,
    );
  if (receipt.notes) lines.push('', `*Observações do pedido:* ${receipt.notes}`);
  if (receipt.fulfillment === 'delivery' && address) {
    lines.push(
      '',
      '*Endereço de entrega*',
      `${address.street}, ${address.number}`,
      `${address.neighborhood}, ${address.city}/${address.state}`,
      `CEP: ${address.postalCode}`,
    );
    if (address.recipient) lines.push(`Destinatário: ${address.recipient}`);
    if (address.complement) lines.push(`Complemento: ${address.complement}`);
    if (address.reference) lines.push(`Referência: ${address.reference}`);
  }
  lines.push('', `*Pagamento:* ${payments[receipt.payment.method]}`);
  if ('brand' in receipt.payment)
    lines.push(
      `Bandeira: ${receipt.payment.brand === 'Amex' ? 'American Express' : receipt.payment.brand}`,
    );
  if (receipt.payment.method === 'cash')
    lines.push(
      receipt.payment.changeFor !== undefined
        ? `Troco para: ${formatCurrency(receipt.payment.changeFor)}`
        : 'Não preciso de troco.',
    );
  lines.push('', `Subtotal: ${formatCurrency(money(receipt.subtotal_cents))}`);
  if (receipt.fulfillment === 'delivery')
    lines.push(`Taxa de entrega: ${formatCurrency(money(receipt.delivery_fee_cents))}`);
  if (receipt.discount_cents > 0)
    lines.push(
      `Desconto${receipt.coupon_code ? ` (${receipt.coupon_code})` : ''}: ${formatCurrency(money(receipt.discount_cents))}`,
    );
  lines.push(
    `*Total: ${formatCurrency(money(receipt.total_cents))}*`,
    '',
    'O registro do pedido não comprova pagamento.',
  );
  return `https://wa.me/${internationalPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
