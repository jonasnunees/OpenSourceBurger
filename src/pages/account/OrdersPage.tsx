/**
 * Exibe o histórico de pedidos e permite carregar mais registros e avaliar compras.
 */
import { useCallback, useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { EmptyState, Feedback, LoadingState } from '../../components/ui/Feedback';
import { useAuth } from '../../app/AuthProvider';
import { getOrders } from '../../services/orders-service';
import type { CustomerOrder } from '../../services/orders-service';
import { formatCurrency } from '../../utils/format-currency';
import { money } from '../../utils/money';
import { OrderReview } from './OrderReview';

const statuses: Record<CustomerOrder['status'], string> = {
  pending: 'Aguardando atendimento',
  preparing: 'Em preparo',
  'out-for-delivery': 'Saiu para entrega',
  completed: 'Concluído',
  cancelled: 'Cancelado',
};

const paymentLabels: Record<CustomerOrder['payment']['method'], string> = {
  cash: 'Dinheiro',
  pix: 'Pix',
  'credit-card': 'Crédito',
  'debit-card': 'Débito',
  'at-store': 'No estabelecimento',
};

const fulfillmentLabels: Record<CustomerOrder['fulfillment'], string> = {
  delivery: 'Entrega',
  pickup: 'Retirada',
  local: 'Consumir no local',
};

export function OrdersPage() {
  const auth = useAuth();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState('');
  const [nextOffset, setNextOffset] = useState(0);
  const [firstLoaded, setFirstLoaded] = useState('');

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError('');
      try {
        const result = await getOrders(auth.getToken, signal);
        if (!signal?.aborted) {
          setOrders(result);
          setHasMore(result.length === 50);
          setNextOffset(result.length);
          setMoreError('');
        }
      } catch (reason) {
        if (!signal?.aborted)
          setError(
            reason instanceof Error ? reason.message : 'Não foi possível carregar os pedidos.',
          );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [auth.getToken],
  );

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [attempt, refresh]);

  useEffect(() => {
    if (firstLoaded) document.getElementById(`order-${firstLoaded}`)?.focus();
  }, [firstLoaded]);

  async function loadMore() {
    if (loadingMore) return;
    setLoadingMore(true);
    setMoreError('');
    try {
      const next = await getOrders(auth.getToken, undefined, nextOffset);
      const known = new Set(orders.map((order) => order.id));
      const added = next.filter((order) => !known.has(order.id));
      setOrders((previous) => {
        const known = new Set(previous.map((order) => order.id));
        return [...previous, ...next.filter((order) => !known.has(order.id))];
      });
      setHasMore(next.length === 50);
      setNextOffset((previous) => previous + next.length);
      setFirstLoaded(added[0]?.id ?? '');
    } catch {
      setMoreError('Não foi possível carregar mais pedidos. Tente novamente.');
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Meus pedidos
      </h1>
      {error && (
        <Feedback
          tone="error"
          title={error}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setLoading(true);
                setAttempt((value) => value + 1);
              }}
            >
              Tentar novamente
            </Button>
          }
        />
      )}
      {loading ? (
        <LoadingState label="Carregando seu histórico…" />
      ) : error ? null : !orders.length ? (
        <EmptyState
          title="Você ainda não fez pedidos"
          action={
            <a href="#/cardapio" className="text-brand underline">
              Explorar cardápio
            </a>
          }
        >
          Seus pedidos aparecerão aqui depois da confirmação.
        </EmptyState>
      ) : (
        <ol className="space-y-5">
          {orders.map((order) => (
            <li
              key={order.id}
              className="space-y-4 rounded-2xl border border-line bg-surface p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 id={`order-${order.id}`} tabIndex={-1} className="text-xl font-bold">
                    Pedido {order.code}
                  </h2>
                  <p className="text-sm text-muted">
                    {new Date(order.createdAt).toLocaleString('pt-BR', {
                      timeZone: 'America/Sao_Paulo',
                    })}
                  </p>
                </div>
                <span className="rounded-full bg-brand/15 px-3 py-2 text-sm font-bold text-brand">
                  {statuses[order.status]}
                </span>
              </div>
              <p>
                {fulfillmentLabels[order.fulfillment]} · {paymentLabels[order.payment.method]}
                {'brand' in order.payment ? ` — ${order.payment.brand}` : ''}
              </p>
              {order.address && (
                <p className="text-sm text-muted">
                  {order.address.street}, {order.address.number} — {order.address.neighborhood},{' '}
                  {order.address.city}/{order.address.state}
                  {order.address.complement ? ` · ${order.address.complement}` : ''}
                  {order.address.reference ? ` · Referência: ${order.address.reference}` : ''}
                </p>
              )}
              <p className="text-lg font-bold">Total: {formatCurrency(money(order.total))}</p>
              {order.reward && (
                <p>
                  Prêmio: {order.reward.name} —{' '}
                  {order.reward.requiredPoints.toLocaleString('pt-BR')} pontos{' '}
                  {order.status === 'cancelled'
                    ? 'devolvidos pelo cancelamento'
                    : 'resgatados neste pedido'}
                  .
                </p>
              )}
              <details className="space-y-4">
                <summary className="min-h-12 cursor-pointer py-3 font-bold text-brand">
                  Ver detalhes do pedido {order.code}
                </summary>
                <ul className="space-y-3 border-t border-line pt-4">
                  {order.items.map((item, index) => (
                    <li key={`${order.id}-${index}`}>
                      {item.quantity} × {item.name} —{' '}
                      {formatCurrency(money(item.unitPrice * item.quantity))}
                      {!!item.selections.length && (
                        <p className="text-sm text-muted">
                          {item.selections.map((selection) => selection.name).join(', ')}
                        </p>
                      )}
                      {item.notes && <p className="text-sm text-muted">{item.notes}</p>}
                    </li>
                  ))}
                </ul>
                {order.payment.method === 'cash' && order.payment.changeFor !== undefined && (
                  <p>Troco para {formatCurrency(money(order.payment.changeFor))}</p>
                )}
                <dl className="space-y-1 border-t border-line pt-4 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt>Subtotal</dt>
                    <dd>{formatCurrency(money(order.subtotal))}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>Entrega</dt>
                    <dd>{formatCurrency(money(order.deliveryFee))}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>Desconto</dt>
                    <dd>{formatCurrency(money(order.discount))}</dd>
                  </div>
                  <div className="flex justify-between gap-4 pt-2 text-lg font-bold">
                    <dt>Total</dt>
                    <dd>{formatCurrency(money(order.total))}</dd>
                  </div>
                </dl>
              </details>
              {order.status === 'completed' && (
                <OrderReview
                  orderId={order.id}
                  token={auth.getToken}
                  initialRating={order.rating}
                />
              )}
            </li>
          ))}
        </ol>
      )}
      {moreError && <Feedback tone="error" title={moreError} />}
      {!loading && !error && hasMore && (
        <Button loading={loadingMore} onClick={() => void loadMore()}>
          {moreError ? 'Tentar carregar mais pedidos' : 'Carregar mais pedidos'}
        </Button>
      )}
      <a href="#/minha-conta" className="text-brand underline">
        Voltar para minha conta
      </a>
    </div>
  );
}
