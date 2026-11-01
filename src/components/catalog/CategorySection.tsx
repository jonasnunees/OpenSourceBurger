/**
 * Organiza os produtos de uma categoria e suas subdivisões para exibição no cardápio.
 */
import { useId, useState } from 'react';
import type { Product } from '../../types/product';
import { ProductCard } from './ProductCard';

function Subcategory({
  name,
  products,
  initiallyOpen,
}: {
  name: string;
  products: Product[];
  initiallyOpen: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const id = useId();
  return (
    <div>
      <h3>
        <button
          type="button"
          className="catalog-subcategory"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          <span aria-hidden="true">{open ? '⌄' : '›'}</span>
          {name}
        </button>
      </h3>
      <div id={id} hidden={!open}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}

export function CategorySection({
  name,
  products,
  search = false,
}: {
  name: string;
  products: Product[];
  search?: boolean;
}) {
  const titleId = useId();
  const groups = [...new Set(products.map((product) => product.subcategoryId).filter(Boolean))];
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className={search ? 'catalog-search-heading' : 'sr-only'}>
        {name}
      </h2>
      {search || groups.length === 0 ? (
        products.map((product) => <ProductCard key={product.id} product={product} />)
      ) : (
        <>
          {products
            .filter((product) => !product.subcategoryId)
            .map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          {groups.map((id, index) => {
            const items = products.filter((product) => product.subcategoryId === id);
            return (
              <Subcategory
                key={id}
                name={items[0].subcategoryName ?? id!}
                products={items}
                initiallyOpen={index === 0}
              />
            );
          })}
        </>
      )}
    </section>
  );
}
