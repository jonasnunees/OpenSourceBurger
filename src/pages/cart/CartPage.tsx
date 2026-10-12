import { useEffect, useRef, useState } from 'react';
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
  const [cart, setCart] = useState(readCart);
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
  const totals = calculateOrderTotals(cart.items);
  const editedItem = cart.items.find((item) => item.id === editing?.id);
  return (
    <div className="space-y-6">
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
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <ul className="space-y-4" aria-label="Itens do pedido">
            {cart.items.map((item, index) => (
              <li key={item.id} className="space-y-4 rounded-xl border border-line bg-surface p-5">
                <h2 className="text-xl font-bold">{item.name}</h2>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt>Preço base por unidade</dt>
                    <dd>{formatCurrency(item.basePrice)}</dd>
                  </div>
                  {item.selections.map((option, optionIndex) => (
                    <div key={`${option.id}-${optionIndex}`} className="flex justify-between gap-4">
                      <dt>{option.name}</dt>
                      <dd>{option.price ? `+ ${formatCurrency(option.price)}` : 'Incluído'}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-4 font-bold">
                    <dt>Valor unitário com personalizações</dt>
                    <dd>{formatCurrency(calculateUnitPrice(item.basePrice, item.selections))}</dd>
                  </div>
                </dl>
                {!item.selections.length && (
                  <p className="text-sm text-muted">Sem personalizações.</p>
                )}
                <p className="text-sm">Observações: {item.notes || 'Nenhuma.'}</p>
                <QuantityControl
                  label={`Quantidade de ${item.name} (item ${index + 1})`}
                  value={item.quantity}
                  onChange={(quantity) =>
                    change(
                      () => updateCartItem(item.id, { quantity, notes: item.notes }),
                      'Quantidade atualizada.',
                    )
                  }
                />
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
                    Editar personalizações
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
            <p>
              {totals.itemCount} {totals.itemCount === 1 ? 'item' : 'itens'}
            </p>
            <dl className="space-y-3">
              <div className="flex justify-between gap-3">
                <dt>Subtotal</dt>
                <dd>{formatCurrency(totals.subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-3 text-lg font-bold">
                <dt>Total dos produtos</dt>
                <dd>{formatCurrency(totals.total)}</dd>
              </div>
            </dl>
            <p className="text-sm text-muted">
              A taxa de entrega será definida após a escolha da modalidade e do endereço.
            </p>
            <a
              href="#/pedido-visitante"
              className="flex min-h-12 items-center justify-center rounded-lg bg-brand px-5 py-3 text-center font-bold text-page hover:bg-brand-hover"
            >
              Continuar como visitante
            </a>
            <a href="#/cardapio" className="block py-3 text-center text-brand underline">
              Adicionar mais produtos
            </a>
          </section>
        </div>
      )}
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
