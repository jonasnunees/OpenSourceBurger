/**
 * Recupera o comprovante do pedido e apresenta seus dados, valores e informações de atendimento.
 */
import { useStore } from '../../app/StoreProvider';
import { useEffect, useState } from 'react';
import { loadConfirmation } from '../../services/checkout-service';
import type { OrderReceipt } from '../../services/checkout-service';
import { Feedback } from '../../components/ui/Feedback';
import { Button } from '../../components/ui/Button';
import { formatCurrency } from '../../utils/format-currency';
import { money } from '../../utils/money';
import type { ApiToken } from '../../services/api-client';
import { orderWhatsAppUrl } from './order-whatsapp';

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
  const store = useStore();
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
      <section className="purchase-page purchase-confirmation space-y-4">
        <h1 className="font-display text-4xl font-bold">Nenhum pedido para confirmar</h1>
        <p>Finalize um pedido para consultar o comprovante nesta sessão.</p>
        <a href="#/cardapio" className="text-brand underline">
          Ir ao cardápio
        </a>
      </section>
    );
  const address = receipt.address_snapshot;
  return (
    <section className="purchase-page purchase-confirmation space-y-4">
      <div className="purchase-success" aria-hidden="true">
        ✓
      </div>
      <p className="purchase-kicker">Recebemos seu pedido</p>
      <h1 tabIndex={-1} className="font-display text-4xl font-bold">
        Pedido confirmado
      </h1>
      <p className="text-muted">Separe este código caso precise falar com a loja.</p>
      <div className="purchase-code">
        <span>Código</span>
        <strong>{receipt.code}</strong>
      </div>
      {receipt.status === 'pending' && store.status === 'ready' && store.data.settings.phone && (
        <div className="space-y-3">
          <p>Para a segunda confirmação, envie o resumo do pedido pelo WhatsApp da loja.</p>
          <a
            className="purchase-primary"
            href={orderWhatsAppUrl(store.data.settings.phone, receipt)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Confirmar pedido no Whatsapp
          </a>
          <p className="text-sm text-muted">
            O WhatsApp abrirá com a mensagem preenchida. Toque em enviar e aguarde a confirmação da
            loja.
          </p>
        </div>
      )}
      <p role="status">
        Pedido {receipt.code} — {statuses[receipt.status] ?? receipt.status}
      </p>
      <p>
        {new Date(receipt.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
      </p>
      <dl className="purchase-receipt" aria-label="Resumo do pedido confirmado">
        <div>
          <dt>Cliente</dt>
          <dd>{receipt.customer_name}</dd>
        </div>
        <div>
          <dt>Modalidade</dt>
          <dd>
            {receipt.fulfillment === 'delivery'
              ? 'Entrega em domicílio'
              : receipt.fulfillment === 'pickup'
                ? 'Retirar no local'
                : 'Consumir no local'}
          </dd>
        </div>
        {address && (
          <div>
            <dt>Endereço</dt>
            <dd>
              {address.street}, {address.number}, {address.neighborhood}, {address.city}/
              {address.state} {address.complement} {address.reference}
            </dd>
          </div>
        )}
        <div>
          <dt>Pagamento</dt>
          <dd>{payments[receipt.payment.method]}</dd>
        </div>
        {'brand' in receipt.payment && (
          <div>
            <dt>Bandeira</dt>
            <dd>{receipt.payment.brand === 'Amex' ? 'American Express' : receipt.payment.brand}</dd>
          </div>
        )}
        {receipt.payment.method === 'cash' && receipt.payment.changeFor !== undefined && (
          <div>
            <dt>Troco para</dt>
            <dd>{formatCurrency(receipt.payment.changeFor)}</dd>
          </div>
        )}
        <div>
          <dt>Itens</dt>
          <dd>{formatCurrency(money(receipt.subtotal_cents))}</dd>
        </div>
        {receipt.fulfillment === 'delivery' && (
          <div>
            <dt>Taxa de entrega</dt>
            <dd>{formatCurrency(money(receipt.delivery_fee_cents))}</dd>
          </div>
        )}
        {receipt.discount_cents > 0 && (
          <div>
            <dt>Desconto{receipt.coupon_code ? ` (${receipt.coupon_code})` : ''}</dt>
            <dd>{formatCurrency(money(receipt.discount_cents))}</dd>
          </div>
        )}
        <div>
          <dt>Total</dt>
          <dd>{formatCurrency(money(receipt.total_cents))}</dd>
        </div>
      </dl>
      {receipt.data.reward && (
        <p>
          Prêmio: {receipt.data.reward.name} —{' '}
          {receipt.data.reward.requiredPoints.toLocaleString('pt-BR')} pontos{' '}
          {receipt.status === 'cancelled'
            ? 'devolvidos pelo cancelamento'
            : 'resgatados para receber junto com o pedido'}
          .
        </p>
      )}
      <details>
        <summary className="min-h-12 py-3">Ver itens e observações</summary>
        <ul className="space-y-3">
          {receipt.data.items.map((item, index) => (
            <li key={index}>
              {item.quantity} × {item.name} —{' '}
              {formatCurrency(money(item.unitPrice * item.quantity))}
              <p className="text-sm text-muted">
                {item.selections.map((option) => option.name).join(', ')} {item.notes}
              </p>
            </li>
          ))}
        </ul>
        {receipt.notes && <p>Observações: {receipt.notes}</p>}
      </details>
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
      {store.status === 'ready' && store.data.settings.phone && (
        <a
          className="purchase-primary"
          href={`https://wa.me/${store.data.settings.phone.replace(/\D/g, '').startsWith('55') ? store.data.settings.phone.replace(/\D/g, '') : `55${store.data.settings.phone.replace(/\D/g, '')}`}?text=${encodeURIComponent(`Olá! Gostaria de falar sobre o pedido ${receipt.code}.`)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Falar com a loja
        </a>
      )}
      <a href="#/cardapio" className="purchase-back">
        Fazer outro pedido
      </a>
    </section>
  );
}
