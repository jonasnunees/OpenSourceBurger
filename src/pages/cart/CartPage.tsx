/**
 * Apresenta os itens do carrinho e permite ajustar quantidades, observações e personalizações.
 */
import { useEffect, useRef, useState } from 'react';
import { useCoupon } from '../coupons/useCoupon';
import { money } from '../../utils/money';
import { useStore } from '../../app/StoreProvider';
import { useAuth } from '../../app/AuthProvider';
import { Modal } from '../../components/ui/Modal';
import { readCart, removeCartItem, updateCartItem } from '../../services/cart-service';
import { getProducts } from '../../services/catalog-service';
import type { Product } from '../../types/product';
import { ProductCustomization } from '../../components/catalog/ProductCustomization';
import { Button } from '../../components/ui/Button';
import { QuantityControl } from '../../components/ui/QuantityControl';
import { EmptyState, Feedback } from '../../components/ui/Feedback';
import {
  calculateItemTotal,
  calculateOrderTotals,
  calculateUnitPrice,
} from '../../utils/cart-calculations';
import { formatCurrency } from '../../utils/format-currency';

export function CartPage() {
  const store = useStore();
  const auth = useAuth();
  const [closed, setClosed] = useState(false);
  const [cart, setCart] = useState(readCart);
  const coupon = useCoupon(
    calculateOrderTotals(cart.items).subtotal,
    auth.session ? auth.getToken : undefined,
    cart.updatedAt,
  );
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<{ id: string; product: Product } | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const editTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const refresh = () => setCart(readCart());
    window.addEventListener('osb-cart-change', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('osb-cart-change', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  function change(action: () => void, message: string) {
    try {
      action();
      setError('');
      setNotice(message);
    } catch {
      setError('Não foi possível salvar o carrinho. Tente novamente.');
      setNotice('');
    }
  }
  async function edit(id: string, productId: string) {
    setLoadingId(id);
    setError('');
    try {
      const product = (await getProducts()).find((value) => value.id === productId);
      if (!product?.available)
        throw new Error(
          'Este produto não está disponível para personalização. Você pode alterar a quantidade, as observações ou removê-lo.',
        );
      if (readCart().items.some((item) => item.id === id)) setEditing({ id, product });
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Não foi possível carregar o produto. Tente novamente.',
      );
    } finally {
      setLoadingId(null);
    }
  }
  const totals = calculateOrderTotals(cart.items, money(0), {
    type: 'fixed',
    amount: money(coupon.discount),
  });
  const editedItem = cart.items.find((item) => item.id === editing?.id);
  return (
    <div className="purchase-page purchase-cart space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Meu carrinho
      </h1>
      <p className="text-muted">
        Revise os produtos, as personalizações e os valores antes de continuar.
      </p>
      {error && <Feedback tone="error" title={error} />}
      <p role="status" className="text-sm text-muted">
        {notice}
      </p>
      {!cart.items.length ? (
        <EmptyState
          title="Seu carrinho está vazio"
          action={
            <a
              href="#/cardapio"
              className="inline-flex min-h-12 items-center rounded-lg bg-brand px-5 font-bold text-page"
            >
              Explorar cardápio
            </a>
          }
        >
          Escolha seus produtos para começar um pedido.
        </EmptyState>
      ) : (
        <div className="grid items-start gap-6">
          <ul className="space-y-4" aria-label="Itens do pedido">
            {cart.items.map((item, index) => (
              <li
                key={item.id}
                className="purchase-cart-item space-y-4 rounded-xl border border-line bg-surface p-4"
              >
                <div className="purchase-cart-item-header">
                  <div className="min-w-0">
                    <h2 className="text-xl font-bold">{item.name}</h2>
                    <p className="text-sm text-muted">
                      Unid.: {formatCurrency(calculateUnitPrice(item.basePrice, item.selections))}
                    </p>
                  </div>
                  <QuantityControl
                    label={`Quantidade de ${item.name} (item ${index + 1})`}
                    value={item.quantity}
                    min={0}
                    onChange={(quantity) =>
                      change(
                        () =>
                          quantity === 0
                            ? removeCartItem(item.id)
                            : updateCartItem(item.id, { quantity, notes: item.notes }),
                        'Quantidade atualizada.',
                      )
                    }
                  />
                </div>
                {item.selections.length > 0 && (
                  <p className="text-sm text-muted">
                    {item.selections.map((option) => option.name).join(', ')}
                  </p>
                )}
                {item.notes && <p className="text-sm text-muted">{item.notes}</p>}
                <details>
                  <summary className="min-h-11 py-3 text-sm text-muted">
                    Detalhes e observações
                  </summary>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt>Preço base por unidade</dt>
                      <dd>{formatCurrency(item.basePrice)}</dd>
                    </div>
                    {item.selections.map((option, optionIndex) => (
                      <div
                        key={`${option.id}-${optionIndex}`}
                        className="flex justify-between gap-4"
                      >
                        <dt>{option.name}</dt>
                        <dd>{option.price ? `+ ${formatCurrency(option.price)}` : 'Incluído'}</dd>
                      </div>
                    ))}
                    <div className="flex justify-between gap-4 font-bold">
                      <dt>Valor unitário com personalizações</dt>
                      <dd>{formatCurrency(calculateUnitPrice(item.basePrice, item.selections))}</dd>
                    </div>
                  </dl>
                  <label className="block space-y-2 text-sm">
                    Editar observações
                    <textarea
                      className="ui-field block py-3"
                      rows={2}
                      maxLength={300}
                      defaultValue={item.notes}
                      key={`${item.id}-${item.notes}`}
                      onBlur={(event) => {
                        const input = event.currentTarget;
                        if (input.value.trim() !== item.notes)
                          change(
                            () =>
                              updateCartItem(item.id, {
                                quantity: item.quantity,
                                notes: input.value,
                              }),
                            'Observações atualizadas.',
                          );
                        input.value =
                          readCart().items.find((value) => value.id === item.id)?.notes ?? '';
                      }}
                    />
                    <span className="text-muted">Até 300 caracteres. Salvo ao sair do campo.</span>
                  </label>
                </details>
                <p className="font-bold">
                  Total do item ({item.quantity} ×): {formatCurrency(calculateItemTotal(item))}
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="secondary"
                    disabled={loadingId !== null}
                    loading={loadingId === item.id}
                    aria-label={`Editar personalizações de ${item.name} (item ${index + 1})`}
                    onClick={(event) => {
                      editTrigger.current = event.currentTarget;
                      void edit(item.id, item.productId);
                    }}
                  >
                    Personalizar meu pedido
                  </Button>
                  <Button
                    variant="danger"
                    aria-label={`Remover ${item.name} (item ${index + 1})`}
                    onClick={() => change(() => removeCartItem(item.id), `${item.name} removido.`)}
                  >
                    Remover
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <section
            aria-label="Resumo do pedido"
            className="space-y-4 rounded-xl border border-line bg-surface p-5"
          >
            <h2 className="text-xl font-bold">Resumo do pedido</h2>
            <a
              href="#/meus-cupons"
              className="inline-flex min-h-12 items-center text-brand underline"
            >
              Meus Cupons
            </a>
            {coupon.applied && (
              <Button variant="secondary" onClick={coupon.remove}>
                Remover cupom {coupon.applied.code}
              </Button>
            )}
            {coupon.checking && <p role="status">Validando...</p>}
            {coupon.error && (
              <Feedback
                tone="error"
                title={coupon.error}
                action={<Button onClick={coupon.retry}>Tentar novamente</Button>}
              />
            )}
            <p>
              {totals.itemCount} {totals.itemCount === 1 ? 'item' : 'itens'}
            </p>
            <dl className="space-y-3">
              <div className="flex justify-between gap-3">
                <dt>Subtotal</dt>
                <dd>{formatCurrency(totals.subtotal)}</dd>
              </div>
              {coupon.discount > 0 && (
                <div className="flex justify-between gap-3">
                  <dt>Desconto ({coupon.code})</dt>
                  <dd>− {formatCurrency(totals.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3 text-lg font-bold">
                <dt>Total dos produtos</dt>
                <dd>{formatCurrency(totals.total)}</dd>
              </div>
            </dl>
            <p className="text-sm text-muted">
              A taxa de entrega será definida após a escolha da modalidade e do endereço.
            </p>
            <Button
              className="w-full"
              disabled={
                store.status !== 'ready' || !auth.ready || coupon.checking || !!coupon.error
              }
              onClick={() => {
                if (store.status !== 'ready') return;
                if (!store.data.settings.isOpen || !store.data.settings.acceptingOrders) {
                  setClosed(true);
                  return;
                }
                window.location.hash = auth.session
                  ? '/modalidade'
                  : '/login?redirect=%2Fmodalidade';
              }}
            >
              Finalizar Pedido
            </Button>
            {store.status === 'error' && (
              <Feedback
                tone="error"
                title="Não foi possível consultar a loja"
                action={<Button onClick={store.retry}>Tentar novamente</Button>}
              />
            )}
            <a href="#/cardapio" className="block py-3 text-center text-brand underline">
              Adicionar mais produtos
            </a>
          </section>
        </div>
      )}
      <Modal
        open={closed}
        onClose={() => setClosed(false)}
        title="Estamos fechados"
        footer={<Button onClick={() => setClosed(false)}>OK</Button>}
      >
        <p>A loja não está recebendo pedidos agora. Seu carrinho está salvo.</p>
        <a href="#/localizacao" className="purchase-back" onClick={() => setClosed(false)}>
          Confira os horários
        </a>
      </Modal>
      {editing && editedItem && (
        <ProductCustomization
          key={editedItem.id}
          product={editing.product}
          item={editedItem}
          onClose={() => {
            setEditing(null);
            setNotice('');
            requestAnimationFrame(() => {
              if (editTrigger.current?.isConnected) editTrigger.current.focus();
            });
          }}
        />
      )}
    </div>
  );
}
