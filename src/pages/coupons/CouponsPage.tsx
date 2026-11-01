/**
 * Mostra as informações de cupons do cliente e orienta sua utilização na compra.
 */
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../app/AuthProvider';
import { useCart } from '../../components/catalog/useCart';
import { StoreIcon } from '../../components/layout/StoreIcon';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/Feedback';
import { normalizeCouponCode, saveCoupon, validateCoupon } from '../../services/coupon-service';
import { calculateOrderTotals } from '../../utils/cart-calculations';
import { readCart } from '../../services/cart-service';
import './coupons.css';

export function CouponsPage() {
  const auth = useAuth();
  const cart = useCart();
  const subtotal = calculateOrderTotals(cart.items).subtotal;
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const active = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  async function apply() {
    if (lock.current) return;
    const normalized = normalizeCouponCode(code);
    setCode(normalized);
    if (!normalized) {
      setMessage('Digite o código do cupom.');
      input.current?.focus();
      return;
    }
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      const result = await validateCoupon(normalized, subtotal, auth.getToken);
      if (calculateOrderTotals(readCart().items).subtotal !== subtotal)
        throw new Error('Seu carrinho mudou. Tente aplicar o cupom novamente.');
      if (!active.current) return;
      saveCoupon(result);
      setSuccess(true);
      setMessage('Cupom aplicado. Abrindo seu carrinho...');
      timer.current = setTimeout(() => {
        window.location.hash = '/carrinho';
      }, 500);
    } catch (reason) {
      if (!active.current) return;
      setMessage(
        reason instanceof Error
          ? reason.message
          : 'Não foi possível validar o cupom agora. Tente novamente.',
      );
      requestAnimationFrame(() => input.current?.focus());
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="coupons-page">
      <header className="mb-6">
        <h1 tabIndex={-1} className="font-display text-[2rem] font-bold leading-tight">
          Meus Cupons
        </h1>
        <p className="mt-1 text-sm text-muted">Seus cupons de desconto disponíveis</p>
      </header>
      <section className="coupon-entry-react" aria-labelledby="coupon-entry-title">
        <div className="coupon-icon">
          <StoreIcon name="ticket" />
        </div>
        <div className="min-w-0">
          <h2 id="coupon-entry-title" className="font-display text-[1.4rem]">
            Tem um cupom do Instagram?
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Digite o código divulgado nos stories para aplicar o desconto no seu carrinho.
          </p>
        </div>
        <form
          noValidate
          className="col-span-full flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void apply();
          }}
        >
          <label className="flex flex-col gap-2 text-sm font-semibold" htmlFor="coupon-code">
            Código do cupom
            <input
              ref={input}
              id="coupon-code"
              className="ui-field"
              inputMode="text"
              autoComplete="off"
              placeholder="Ex: STORY10"
              required
              value={code}
              disabled={busy}
              aria-invalid={!!message && !success}
              aria-describedby="coupon-feedback"
              onChange={(event) => {
                setCode(event.target.value);
                setMessage('');
                setSuccess(false);
              }}
            />
          </label>
          <Button
            type="submit"
            loading={busy}
            loadingLabel={success ? 'Aplicar cupom' : 'Validando...'}
          >
            <StoreIcon name="ticket" />
            Aplicar cupom
          </Button>
          <p
            id="coupon-feedback"
            role="status"
            aria-live="polite"
            className={`min-h-5 text-sm ${success ? 'text-success' : 'text-danger'}`}
          >
            {message}
          </p>
        </form>
      </section>
      <div className="coupon-empty-icon">
        <StoreIcon name="ticket" />
      </div>
      <EmptyState
        title="Nenhum cupom disponível"
        action={
          <a
            href="#/promocoes"
            className="inline-flex min-h-12 items-center gap-2 text-brand underline"
          >
            <StoreIcon name="star" />
            Ver promoções
          </a>
        }
      >
        Você não possui cupons no momento. Fique de olho nas nossas promoções!
      </EmptyState>
    </div>
  );
}
