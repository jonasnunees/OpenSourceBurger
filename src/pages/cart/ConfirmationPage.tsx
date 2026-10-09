import { useEffect, useState } from 'react';
import { loadConfirmation } from '../../services/checkout-service';
import type { OrderReceipt } from '../../services/checkout-service';
import { Feedback } from '../../components/ui/Feedback';
import { Button } from '../../components/ui/Button';
import { formatCurrency } from '../../utils/format-currency';
import { money } from '../../utils/money';
import type { ApiToken } from '../../services/api-client';

const statuses: Record<string, string> = {
  pending: 'Aguardando atendimento',
  preparing: 'Em preparo',
  'out-for-delivery': 'Saiu para entrega',
  completed: 'Concluído',
  cancelled: 'Cancelado',
};
const payments = {
  cash: 'Dinheiro',
  pix: 'Pix',
  'credit-card': 'Crédito',
  'debit-card': 'Débito',
  'at-store': 'No estabelecimento',
};
export function ConfirmationPage({ token }: { token?: ApiToken }) {
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    loadConfirmation(token)
      .then((value) => {
        if (active) {
          setReceipt(value);
          setLoading(false);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error ? reason.message : 'Não foi possível consultar o pedido.',
          );
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [token, attempt]);
  if (loading) return <Feedback tone="warning" title="Consultando pedido registrado…" />;
  if (error)
    return (
      <Feedback
        tone="error"
        title={error}
        action={
          <Button
            onClick={() => {
              setError('');
              setLoading(true);
              setAttempt((value) => value + 1);
            }}
          >
            Tentar novamente
          </Button>
        }
      />
    );
  if (!receipt)
    return (
      <section className="space-y-4">
        <h1 className="font-display text-4xl font-bold">Nenhum pedido para confirmar</h1>
        <p>Finalize um pedido para consultar o comprovante nesta sessão.</p>
        <a href="#/cardapio" className="text-brand underline">
          Ir ao cardápio
        </a>
      </section>
    );
  const address = receipt.address_snapshot;
  return (
    <section className="space-y-4">
      <h1 tabIndex={-1} className="font-display text-4xl font-bold">
        Pedido registrado
      </h1>
      <p role="status">
        Pedido {receipt.code} — {statuses[receipt.status] ?? receipt.status}
      </p>
      <p>
        {new Date(receipt.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
      </p>
      <p>Cliente: {receipt.customer_name}</p>
      <p>
        Modalidade:{' '}
        {receipt.fulfillment === 'delivery'
          ? 'Entrega'
          : receipt.fulfillment === 'pickup'
            ? 'Retirada'
            : 'Consumir no local'}
      </p>
      {address && (
        <p>
          Endereço: {address.street}, {address.number}, {address.neighborhood}, {address.city}/
          {address.state} {address.complement} {address.reference}
        </p>
      )}
      <ul className="space-y-3">
        {receipt.data.items.map((item, index) => (
          <li key={index}>
            {item.quantity} × {item.name} — {formatCurrency(money(item.unitPrice * item.quantity))}
            <p className="text-sm text-muted">
              {item.selections.map((option) => option.name).join(', ')} {item.notes}
            </p>
          </li>
        ))}
      </ul>
      <p>Subtotal: {formatCurrency(money(receipt.subtotal_cents))}</p>
      <p>Entrega: {formatCurrency(money(receipt.delivery_fee_cents))}</p>
      <p>
        Desconto{receipt.coupon_code ? ` (${receipt.coupon_code})` : ''}:{' '}
        {formatCurrency(money(receipt.discount_cents))}
      </p>
      <p className="text-xl font-bold">Total: {formatCurrency(money(receipt.total_cents))}</p>
      <p>
        Pagamento: {payments[receipt.payment.method]}{' '}
        {'brand' in receipt.payment ? receipt.payment.brand : ''}
      </p>
      {receipt.payment.method === 'cash' && receipt.payment.changeFor !== undefined && (
        <p>Troco para: {formatCurrency(receipt.payment.changeFor)}</p>
      )}
      {receipt.notes && <p>Observações: {receipt.notes}</p>}
      <p>
        {receipt.status === 'cancelled'
          ? 'O pedido foi cancelado. Entre em contato com a loja para esclarecer o motivo.'
          : receipt.status === 'completed'
            ? 'Pedido concluído. Obrigado pela preferência!'
            : receipt.fulfillment === 'delivery'
              ? 'Aguarde o atendimento da loja e a entrega no endereço informado.'
              : receipt.fulfillment === 'pickup'
                ? 'Aguarde a orientação da loja para retirar e informe o código do pedido na retirada.'
                : 'Informe o código do pedido à equipe no estabelecimento.'}
      </p>
      <p>
        O registro do pedido não comprova pagamento. Combine o pagamento com a loja pela forma
        escolhida.
      </p>
      <a href="#/cardapio" className="text-brand underline">
        Voltar ao cardápio
      </a>
    </section>
  );
}
