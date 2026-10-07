import { useId } from 'react';
import type { Product } from '../../types/product';
import { ProductCard } from './ProductCard';

export function CategorySection({ name, products }: { name: string; products: Product[] }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="space-y-4">
      <h2 id={titleId} className="font-display text-3xl font-bold">
        {name}
      </h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
