/**
 * Apresenta um produto do cardápio com suas informações e o acesso à compra.
 */
import { useState } from 'react';
import type { Product } from '../../types/product';
import { formatCurrency } from '../../utils/format-currency';
import { addCartItem, readCart, removeCartItem, updateCartItem } from '../../services/cart-service';
import { createCustomizedItem } from '../../utils/product-customization';
import { ProductCustomization } from './ProductCustomization';
import { useCart } from './useCart';

export function ProductCard({ product }: { product: Product }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const [customizing, setCustomizing] = useState(false);
  const [error, setError] = useState('');
  const cart = useCart();
  const quantity = cart.items
    .filter((item) => item.productId === product.id)
    .reduce((sum, item) => sum + item.quantity, 0);
  const customizable =
    product.customizable ?? (product.optionGroups.length > 0 || product.addOns.length > 0);
  function change(increase: boolean) {
    if (increase && customizable) {
      setCustomizing(true);
      return;
    }
    try {
      const item = [...readCart().items].reverse().find((value) => value.productId === product.id);
      if (increase) {
        if (item && !item.selections.length && !item.notes)
          updateCartItem(item.id, { quantity: item.quantity + 1, notes: '' });
        else
          addCartItem(
            createCustomizedItem(
              product,
              { groups: {}, addOns: [], notes: '', quantity: 1 },
              crypto.randomUUID(),
            ),
          );
      } else if (item) {
        if (item.quantity === 1) removeCartItem(item.id);
        else updateCartItem(item.id, { quantity: item.quantity - 1, notes: item.notes });
      }
      setError('');
    } catch {
      setError('Não foi possível atualizar o carrinho. Tente novamente.');
    }
  }
  const emoji = /batata/.test(product.id)
    ? '🍟'
    : /picole/.test(product.id)
      ? '🍦'
      : product.categoryId === 'gelados' || product.categoryId === 'sorvetes'
        ? '🍨'
        : product.categoryId === 'bebidas'
          ? '🥤'
          : product.categoryId === 'picoles-kibon'
            ? '🍫'
            : product.categoryId === 'doces'
              ? '🍬'
              : '🍔';
  return (
    <article className="catalog-product">
      {product.imageUrl && failedImage !== product.imageUrl ? (
        <img
          src={product.imageUrl}
          alt={product.name}
          loading="lazy"
          width="96"
          height="96"
          className="catalog-thumbnail"
          onError={() => setFailedImage(product.imageUrl ?? null)}
        />
      ) : (
        <span className="catalog-thumbnail catalog-placeholder" aria-hidden="true">
          {emoji}
        </span>
      )}
      <div className="catalog-product-info">
        <h3>{product.name}</h3>
        <p className="catalog-price">
          {(product.startingPrice ?? customizable) ? 'a partir de ' : ''}
          {formatCurrency(product.price)}
        </p>
        {product.description && <p className="catalog-description">{product.description}</p>}
        {!product.available && <p className="text-sm text-muted">Indisponível</p>}
      </div>
      <div className="catalog-quantity" role="group" aria-label={`Quantidade de ${product.name}`}>
        <button
          type="button"
          aria-label={`Remover um ${product.name}`}
          disabled={quantity === 0}
          onClick={() => change(false)}
        >
          −
        </button>
        <span aria-live="polite" aria-atomic="true">
          {quantity}
        </span>
        <button
          type="button"
          aria-label={`Adicionar um ${product.name}`}
          disabled={!product.available}
          onClick={() => change(true)}
        >
          +
        </button>
      </div>
      {error && (
        <p role="alert" className="col-span-2 px-4 text-danger">
          {error}
        </p>
      )}
      {customizing && (
        <ProductCustomization product={product} onClose={() => setCustomizing(false)} />
      )}
    </article>
  );
}
