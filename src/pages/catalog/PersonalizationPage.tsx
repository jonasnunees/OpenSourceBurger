/**
 * Localiza o produto ou item em edição e abre sua interface de personalização.
 */
import { useEffect, useState } from 'react';
import { ProductCustomization } from '../../components/catalog/ProductCustomization';
import { Feedback, LoadingState } from '../../components/ui/Feedback';
import { getProducts } from '../../services/catalog-service';
import type { Product } from '../../types/product';

export function PersonalizationPage() {
  const id = new URLSearchParams(window.location.hash.split('?')[1]).get('id');
  const [product, setProduct] = useState<Product>();
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState(id ? '' : 'Informe o produto que deseja personalizar.');
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    getProducts(controller.signal).then(
      (products) => {
        if (controller.signal.aborted) return;
        const found = products.find((item) => item.id === id && item.available);
        setProduct(found);
        setError(found ? '' : 'Produto não encontrado ou indisponível.');
        setLoading(false);
      },
      () => {
        if (controller.signal.aborted) return;
        setError('Não foi possível carregar o produto. Atualize para tentar novamente.');
        setLoading(false);
      },
    );
    return () => controller.abort();
  }, [id]);
  return (
    <div className="purchase-page space-y-6">
      <h1 tabIndex={-1}>Personalizar produto</h1>
      <a href="#/cardapio">Voltar ao cardápio</a>
      {loading && <LoadingState label="Carregando produto…" />}
      {error && <Feedback tone="error" title={error} />}
      {product && (
        <ProductCustomization
          product={product}
          onClose={() => {
            window.location.hash = '/carrinho';
          }}
        />
      )}
    </div>
  );
}
