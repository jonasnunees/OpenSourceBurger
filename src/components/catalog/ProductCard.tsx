import { useState } from 'react';
import type { Product } from '../../types/product';
import { formatCurrency } from '../../utils/format-currency';
import { money } from '../../utils/money';
import { Button } from '../ui/Button';
import { ProductCustomization } from './ProductCustomization';

export function ProductCard({ product }: { product: Product }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const [customizing, setCustomizing] = useState(false);
  const sizes = product.optionGroups.find((group) => group.replacesBasePrice)?.options;
  const price = sizes?.length ? Math.min(...sizes.map((option) => option.price)) : product.price;
  return (
    <article className="flex gap-4 rounded-xl border border-line bg-surface p-4">
      {product.imageUrl && failedImage !== product.imageUrl ? (
        <img
          src={product.imageUrl}
          alt={product.name}
          loading="lazy"
          width="112"
          height="112"
          className="size-24 shrink-0 rounded-lg object-cover sm:size-28"
          onError={() => setFailedImage(product.imageUrl ?? null)}
        />
      ) : (
        <div className="flex size-24 shrink-0 items-center justify-center rounded-lg bg-field text-center text-sm text-muted sm:size-28">
          Sem imagem
        </div>
      )}
      <div className="min-w-0 space-y-2">
        <h3 className="text-lg font-bold">{product.name}</h3>
        <p className="text-sm text-muted">{product.description || 'Descrição não informada.'}</p>
        <p className="font-bold text-brand">
          {sizes?.length ? 'A partir de ' : ''}
          {formatCurrency(money(price))}
        </p>
        <p className={`text-sm ${product.available ? 'text-success' : 'text-muted'}`}>
          {product.available ? 'Disponível' : 'Indisponível'}
        </p>
        <Button disabled={!product.available} onClick={() => setCustomizing(true)}>
          Personalizar {product.name}
        </Button>
        {customizing && (
          <ProductCustomization product={product} onClose={() => setCustomizing(false)} />
        )}
      </div>
    </article>
  );
}
