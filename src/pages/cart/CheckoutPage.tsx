import { useEffect, useRef, useState } from 'react';
import {
  readCheckoutDraft,
  saveCheckoutDraft,
  clearPurchaseDraft,
} from '../../services/purchase-draft-service';
import { useStore } from '../../app/StoreProvider';
import { readCart, removeCartItem } from '../../services/cart-service';
import { readGuest, guestErrors } from '../../services/guest-service';
import {
  readFulfillment,
  evaluateFulfillment,
  deliveryArea,
} from '../../services/fulfillment-service';
import {
  cardBrands,
  paymentError,
  submitCheckout,
  pendingCheckoutOrder,
} from '../../services/checkout-service';
import type { Payment } from '../../types/order';
import { calculateOrderTotals, calculateItemTotal } from '../../utils/cart-calculations';
import { formatCurrency } from '../../utils/format-currency';
import { money, moneyFromReais } from '../../utils/money';
import { sendApiData } from '../../services/api-client';
import type { ApiToken } from '../../services/api-client';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Input } from '../../components/ui/Input';
import { Feedback } from '../../components/ui/Feedback';

export function CheckoutPage({ token }: { token?: ApiToken }) {
  const store = useStore();
  const [draft] = useState(readCheckoutDraft);
  const [draftError, setDraftError] = useState('');
  const [pending, setPending] = useState(pendingCheckoutOrder);
  const [method, setMethod] = useState<Payment['method']>(draft.method);
  const [brand, setBrand] = useState(draft.brand);
  const [change, setChange] = useState(draft.change);
  const [notes, setNotes] = useState(draft.notes);
  const [coupon, setCoupon] = useState(draft.coupon);
  const [applied, setApplied] = useState<{
    code: string;
    subtotal: number;
    discount: number;
  } | null>(draft.applied);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [cart, setCart] = useState(readCart);
  useEffect(() => {
    const refresh = () => setCart(readCart());
    window.addEventListener('osb-cart-change', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('osb-cart-change', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  useEffect(() => {
    try {
      saveCheckoutDraft({ method, brand, change, notes, coupon, applied });
      setDraftError('');
    } catch {
      setDraftError(
        'Não foi possível salvar os dados do checkout nesta aba. Tente novamente antes de sair.',
      );
    }
  }, [method, brand, change, notes, coupon, applied]);
  if (store.status !== 'ready')
    return (
      <Feedback
        tone={store.status === 'error' ? 'error' : 'warning'}
        title="Carregando dados do checkout"
        action={
          store.status === 'error' ? (
            <Button onClick={store.retry}>Tentar novamente</Button>
          ) : undefined
        }
      />
    );
  const storeData = store.data;
  const guest = readGuest();
  const selection = readFulfillment();
  const fulfillment = evaluateFulfillment(storeData, selection);
  const delivery = selection.modality === 'delivery';
  const base = calculateOrderTotals(cart.items, fulfillment.fee);
  const discount = applied?.subtotal === base.subtotal ? applied.discount : 0;
  const totals = calculateOrderTotals(cart.items, fulfillment.fee, {
    type: 'fixed',
    amount: money(discount),
  });
  const identity = guestErrors(guest);
  const blocking = !cart.items.length
    ? 'Seu carrinho está vazio.'
    : !token && (identity.name || identity.phone)
      ? 'Informe seus dados antes de finalizar.'
      : fulfillment.error;
  async function submit() {
    if (lock.current || (!pending && blocking)) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const payment: Payment = pending
        ? { method: 'at-store' }
        : delivery
          ? method === 'credit-card' || method === 'debit-card'
            ? { method, brand }
            : method === 'cash'
              ? {
                  method,
                  ...(change
                    ? { changeFor: moneyFromReais(Number(change.replace(',', '.'))) }
                    : {}),
                }
              : { method }
          : { method: 'at-store' };
      const invalid = pending ? '' : paymentError(payment, totals.total, delivery);
      if (invalid) throw new Error(invalid);
      if (!pending && notes.length > 300)
        throw new Error('Use até 300 caracteres nas observações.');
      await submitCheckout(
        pending ?? {
          fulfillment: selection.modality,
          customer: { name: guest.name.trim(), phone: guest.phone.replace(/\D/g, '') },
          ...(delivery
            ? {
                address: selection.address,
                deliveryAreaId: deliveryArea(storeData, selection.address)?.id,
              }
            : {}),
          payment,
          notes: notes.trim(),
          ...(applied && applied.subtotal === base.subtotal ? { couponCode: applied.code } : {}),
          items: cart.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            selectionIds: item.selections.map((option) => option.id),
            notes: item.notes,
          })),
        },
        token,
      );
      // Preserve any cart that differs from the original uncertain submission.
      const matchesPending =
        !pending ||
        JSON.stringify(pending.items) ===
          JSON.stringify(
            cart.items.map((line) => ({
              productId: line.productId,
              quantity: line.quantity,
              selectionIds: line.selections.map((option) => option.id),
              notes: line.notes,
            })),
          );
      for (const item of matchesPending ? cart.items : []) {
        try {
          if (
            JSON.stringify(readCart().items.find((value) => value.id === item.id)) ===
            JSON.stringify(item)
          )
            removeCartItem(item.id);
        } catch {
          /* A confirmed order must remain visible even if storage is unavailable. */
        }
      }
      try {
        clearPurchaseDraft();
      } catch {
        /* The confirmed receipt remains available. */
      }
      window.location.hash = '/pedido-confirmado';
    } catch (reason) {
      setPending(pendingCheckoutOrder());
      setError(
        reason instanceof Error
          ? reason.message
          : 'Não foi possível enviar o pedido. Tente novamente.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="purchase-page space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Finalizar pedido
      </h1>
      {blocking && <Feedback tone="warning" title={blocking} />}
      {error && <Feedback tone="error" title={error} />}
      {draftError && <Feedback tone="error" title={draftError} />}
      {pending && (
        <Feedback
          tone="warning"
          title="Há um envio sem confirmação. Tente novamente para consultar ou concluir o mesmo pedido."
          action={
            <Button loading={busy} onClick={() => void submit()}>
              Tentar novamente
            </Button>
          }
        />
      )}
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <fieldset disabled={busy || !!pending} className="space-y-4">
          <label className="block">
            Observações
            <textarea
              className="ui-field block py-3"
              aria-label="Observações"
              rows={4}
              placeholder="Alguma observação para esse pedido? Digite aqui..."
              maxLength={300}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
            <span>{notes.length} / 300</span>
          </label>
          <section className="space-y-2">
            <h2 className="text-xl font-bold">Opção de entrega</h2>
            <p className="purchase-readonly">
              {delivery
                ? 'Entrega em domicílio'
                : selection.modality === 'local'
                  ? 'Consumir no local'
                  : 'Retirar no local'}
            </p>
            {delivery && selection.address && (
              <p>
                {selection.address.street}, {selection.address.number} —{' '}
                {selection.address.neighborhood}
                {selection.address.complement ? ` · ${selection.address.complement}` : ''}
              </p>
            )}
          </section>
          {delivery ? (
            <>
              <Select
                label="Forma de pagamento"
                value={method}
                onChange={(event) => {
                  setMethod(event.target.value as Payment['method']);
                  setBrand('');
                }}
                required
              >
                <option value="at-store">Selecione</option>
                <option value="cash">Dinheiro (R$)</option>
                <option value="pix">Pix (Entregador)</option>
                <option value="credit-card">Cartão de Crédito (Entregador)</option>
                <option value="debit-card">Cartão de Débito (Entregador)</option>
              </Select>
              {(method === 'credit-card' || method === 'debit-card') && (
                <Select
                  label="Bandeira"
                  required
                  value={brand}
                  onChange={(event) => setBrand(event.target.value)}
                >
                  <option value="">Selecione</option>
                  {cardBrands.map((value) => (
                    <option key={value} value={value}>
                      {value === 'Amex' ? 'American Express' : value}
                    </option>
                  ))}
                </Select>
              )}
              {method === 'cash' && (
                <Input
                  label="Troco para (opcional, em reais)"
                  inputMode="decimal"
                  value={change}
                  onChange={(event) => setChange(event.target.value)}
                />
              )}
            </>
          ) : (
            <section className="space-y-2">
              <h2 className="text-xl font-bold">Forma de pagamento</h2>
              <p className="purchase-readonly">Pagar no estabelecimento</p>
            </section>
          )}
          {token && (
            <>
              <Input
                label="Cupom"
                value={coupon}
                onChange={(event) => {
                  setCoupon(event.target.value);
                  setApplied(null);
                }}
              />
              <Button
                onClick={async () => {
                  if (lock.current) return;
                  lock.current = true;
                  setBusy(true);
                  try {
                    const result = await sendApiData<{ discount: number }>(
                      '/api/coupons',
                      'POST',
                      { code: coupon, subtotal: base.subtotal },
                      token,
                    );
                    setApplied({
                      code: coupon.trim().toUpperCase(),
                      subtotal: base.subtotal,
                      discount: result.discount,
                    });
                    setError('');
                  } catch (reason) {
                    setApplied(null);
                    setError(reason instanceof Error ? reason.message : 'Cupom inválido.');
                  } finally {
                    lock.current = false;
                    setBusy(false);
                  }
                }}
              >
                Aplicar cupom
              </Button>
            </>
          )}
          <details>
            <summary className="min-h-12 py-3">Ver itens do pedido</summary>
            <ul className="space-y-3">
              {cart.items.map((item) => (
                <li key={item.id}>
                  {item.quantity} × {item.name} — {formatCurrency(calculateItemTotal(item))}
                  <p className="text-sm text-muted">
                    {item.selections.map((option) => option.name).join(', ')} {item.notes}
                  </p>
                </li>
              ))}
            </ul>
          </details>
          <section aria-label="Resumo do pedido" className="purchase-summary space-y-2">
            <p>Itens: {formatCurrency(totals.subtotal)}</p>
            {delivery && <p>+ Taxa de Entrega: {formatCurrency(totals.deliveryFee)}</p>}
            {totals.discount > 0 && <p>− Desconto: {formatCurrency(totals.discount)}</p>}
            <p className="text-xl font-bold">Total do Pedido: {formatCurrency(totals.total)}</p>
            <p className="text-sm text-muted">
              Valores e disponibilidade serão conferidos pela loja ao enviar.
            </p>
          </section>
          <Button
            type="submit"
            loading={busy}
            loadingLabel="Enviando pedido…"
            disabled={!!blocking}
          >
            Finalizar pedido
          </Button>
        </fieldset>
      </form>
      <a href={delivery ? '#/endereco-de-entrega' : '#/modalidade'} className="purchase-back">
        {delivery ? 'Voltar ao endereço de entrega' : 'Voltar à modalidade'}
      </a>
      <a href="#/pedido-visitante" className="text-brand underline">
        Editar identificação
      </a>
    </div>
  );
}
