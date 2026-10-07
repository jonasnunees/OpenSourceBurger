import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../app/StoreProvider';
import { readCart, removeCartItem } from '../../services/cart-service';
import { readGuest, guestErrors } from '../../services/guest-service';
import {
  readFulfillment,
  evaluateFulfillment,
  deliveryArea,
} from '../../services/fulfillment-service';
import { cardBrands, paymentError, submitCheckout } from '../../services/checkout-service';
import type { CheckoutResult } from '../../services/checkout-service';
import type { Payment } from '../../types/order';
import { calculateOrderTotals, calculateItemTotal } from '../../utils/cart-calculations';
import { formatCurrency } from '../../utils/format-currency';
import { money, moneyFromReais } from '../../utils/money';
import { sendApiData } from '../../services/api-client';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Input } from '../../components/ui/Input';
import { Feedback } from '../../components/ui/Feedback';

export function CheckoutPage({ token }: { token?: string }) {
  const store = useStore();
  const [method, setMethod] = useState<Payment['method']>('at-store');
  const [brand, setBrand] = useState('');
  const [change, setChange] = useState('');
  const [notes, setNotes] = useState('');
  const [coupon, setCoupon] = useState('');
  const [applied, setApplied] = useState<{
    code: string;
    subtotal: number;
    discount: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<CheckoutResult | null>(null);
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
  if (confirmed)
    return (
      <section className="space-y-4">
        <h1 tabIndex={-1} className="font-display text-4xl font-bold">
          Pedido confirmado
        </h1>
        <p role="status">Pedido {confirmed.code} enviado com sucesso.</p>
        <p>Subtotal: {formatCurrency(money(confirmed.subtotal_cents))}</p>
        <p>Entrega: {formatCurrency(money(confirmed.delivery_fee_cents))}</p>
        <p>Desconto: {formatCurrency(money(confirmed.discount_cents))}</p>
        <p className="text-xl font-bold">Total: {formatCurrency(money(confirmed.total_cents))}</p>
        <a href="#/cardapio" className="text-brand underline">
          Voltar ao cardápio
        </a>
      </section>
    );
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
    if (lock.current || blocking) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const payment: Payment = delivery
        ? method === 'credit-card' || method === 'debit-card'
          ? { method, brand }
          : method === 'cash'
            ? {
                method,
                ...(change ? { changeFor: moneyFromReais(Number(change.replace(',', '.'))) } : {}),
              }
            : { method }
        : { method: 'at-store' };
      const invalid = paymentError(payment, totals.total, delivery);
      if (invalid) throw new Error(invalid);
      if (notes.length > 300) throw new Error('Use até 300 caracteres nas observações.');
      const result = await submitCheckout(
        {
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
      setConfirmed(result);
      // Only clear the submitted lines, preserving products added in another tab.
      for (const item of cart.items) {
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
    } catch (reason) {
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
    <div className="space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Finalizar pedido{delivery ? ' com entrega' : ''}
      </h1>
      {blocking && <Feedback tone="warning" title={blocking} />}
      {error && <Feedback tone="error" title={error} />}
      <p>
        {delivery
          ? `${selection.address?.street}, ${selection.address?.number} — ${selection.address?.neighborhood}`
          : selection.modality === 'local'
            ? 'Consumir no local'
            : 'Retirar no local'}
      </p>
      <a href="#/modalidade" className="text-brand underline">
        Editar modalidade e endereço
      </a>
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
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <fieldset disabled={busy} className="space-y-4">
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
                <option value="cash">Dinheiro</option>
                <option value="pix">Pix</option>
                <option value="credit-card">Crédito</option>
                <option value="debit-card">Débito</option>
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
                    <option key={value}>{value}</option>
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
            <p>Pagamento no estabelecimento.</p>
          )}
          <label className="block">
            Observações
            <textarea
              className="ui-field block"
              maxLength={300}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
            <span>{notes.length} / 300</span>
          </label>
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
          <section
            aria-label="Resumo financeiro"
            className="space-y-2 rounded-xl border border-line p-5"
          >
            <p>Subtotal: {formatCurrency(totals.subtotal)}</p>
            <p>Taxa de entrega: {formatCurrency(totals.deliveryFee)}</p>
            <p>Descontos: {formatCurrency(totals.discount)}</p>
            <p className="text-xl font-bold">Total: {formatCurrency(totals.total)}</p>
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
      <a href="#/pedido-visitante" className="text-brand underline">
        Editar identificação
      </a>
    </div>
  );
}
