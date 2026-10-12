import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { EmptyState, Feedback, LoadingState } from '../../components/ui/Feedback';
import { getProducts } from '../../services/catalog-service';
import { addCartItem } from '../../services/cart-service';
import type { Product } from '../../types/product';
import { createCustomizedItem } from '../../utils/product-customization';
import { PROMOTION_CONTENT } from './promotion-content';

export function PromotionsPage() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [toast, setToast] = useState({ message: '', sequence: 0 });
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    getProducts(controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) setProducts(items);
      },
      () => {
        if (!controller.signal.aborted) setFailed(true);
      },
    );
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => {
    if (!toast.message) return;
    const timer = window.setTimeout(() => setToast((value) => ({ ...value, message: '' })), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!products || !listRef.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -50px 0px' },
    );
    const cards = listRef.current.querySelectorAll('.promotion-card');
    cards.forEach((card) => {
      card.classList.add('promotion-reveal');
      observer.observe(card);
    });
    return () => observer.disconnect();
  }, [products]);
  const promotions = PROMOTION_CONTENT.flatMap((content) => {
    const product = products?.find(
      (item) => item.id === content.id && item.categoryId === 'promotions',
    );
    return product ? [{ content, product }] : [];
  });
  function add(product: Product) {
    let message: string;
    try {
      addCartItem(
        createCustomizedItem(
          product,
          { groups: {}, addOns: [], notes: '', quantity: 1 },
          crypto.randomUUID(),
        ),
      );
      message = `✓ ${product.name} adicionado ao carrinho!`;
    } catch {
      message = 'Não foi possível adicionar esta promoção.';
    }
    setToast((value) => ({ message, sequence: value.sequence + 1 }));
  }
  return (
    <div className="promotions-page">
      <h1 tabIndex={-1} className="sr-only">
        Promoções
      </h1>
      {failed ? (
        <Feedback
          tone="error"
          title="Não foi possível carregar as promoções"
          action={
            <Button
              onClick={() => {
                setFailed(false);
                setProducts(null);
                setAttempt((value) => value + 1);
              }}
            >
              Tentar novamente
            </Button>
          }
        >
          Confira sua conexão e tente novamente.
        </Feedback>
      ) : products === null ? (
        <LoadingState label="Carregando promoções…" />
      ) : promotions.length === 0 ? (
        <EmptyState title="Nenhuma promoção disponível">
          Volte mais tarde para conferir as ofertas.
        </EmptyState>
      ) : (
        <div
          ref={listRef}
          className="promotions-list"
          role="region"
          aria-label="Lista de promoções disponíveis hoje"
        >
          {promotions.map(({ content, product }) => (
            <article key={product.id} className="promotion-card">
              <button
                type="button"
                className="promotion-action"
                aria-label={`Adicionar ao carrinho: ${content.title}`}
                onClick={() => add(product)}
              >
                <span className="promotion-figure">
                  <img
                    src={content.imageUrl}
                    alt={content.imageAlt}
                    width="640"
                    height="320"
                    loading="lazy"
                  />
                </span>
                <span className="promotion-body">
                  <span role="heading" aria-level={2} className="promotion-title">
                    {content.title}
                  </span>
                  <span className="promotion-badge">
                    <span aria-hidden="true">⚠️</span> {content.badge}
                  </span>
                  <span className="promotion-detail">{content.detail}</span>
                  <span className="promotion-cta" aria-hidden="true">
                    Promoção válida hoje — Aproveite!
                  </span>
                </span>
              </button>
            </article>
          ))}
        </div>
      )}
      <div
        className={`promotion-toast${toast.message ? ' is-visible' : ''}`}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <span key={toast.sequence}>{toast.message}</span>
      </div>
    </div>
  );
}
