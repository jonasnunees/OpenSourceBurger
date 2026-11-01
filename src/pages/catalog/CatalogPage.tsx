/**
 * Carrega o cardápio e organiza os produtos por categoria, com busca pelo texto informado.
 */
import { useEffect, useState } from 'react';
import { useStore } from '../../app/StoreProvider';
import { CategorySection } from '../../components/catalog/CategorySection';
import { useCart } from '../../components/catalog/useCart';
import { SearchInput } from '../../components/ui/SearchInput';
import { Button } from '../../components/ui/Button';
import { EmptyState, Feedback, LoadingState } from '../../components/ui/Feedback';
import { getProducts } from '../../services/catalog-service';
import type { Product } from '../../types/product';

type CatalogState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; products: Product[] };
function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');
}

export function CatalogPage() {
  const store = useStore();
  const cart = useCart();
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const [state, setState] = useState<CatalogState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    getProducts(controller.signal).then(
      (products) => {
        if (!controller.signal.aborted) setState({ status: 'ready', products });
      },
      () => {
        if (!controller.signal.aborted) setState({ status: 'error' });
      },
    );
    return () => controller.abort();
  }, [attempt]);
  const products = state.status === 'ready' ? state.products : [];
  const configured = store.status === 'ready' ? (store.data.categories ?? []) : [];
  const ids = [
    ...new Set([...configured.map((item) => item.id), ...products.map((item) => item.categoryId)]),
  ].filter((id) => products.some((item) => item.categoryId === id));
  const selected = ids.includes(category) ? category : ids[0];
  const nameOf = (id: string) => configured.find((item) => item.id === id)?.name ?? id;
  const term = normalize(query.trim());
  const visible = products.filter((product) =>
    term
      ? normalize(`${product.name} ${product.description}`).includes(term)
      : product.categoryId === selected,
  );
  return (
    <div className="catalog-page">
      <h1 tabIndex={-1} className="sr-only">
        Cardápio
      </h1>
      {state.status === 'loading' ? (
        <LoadingState label="Carregando cardápio…" />
      ) : state.status === 'error' ? (
        <Feedback
          tone="error"
          title="Não foi possível carregar o cardápio"
          action={
            <Button
              onClick={() => {
                setState({ status: 'loading' });
                setAttempt((value) => value + 1);
              }}
            >
              Tentar novamente
            </Button>
          }
        >
          Confira sua conexão e tente novamente.
        </Feedback>
      ) : products.length === 0 ? (
        <EmptyState title="Cardápio vazio">
          Ainda não há produtos no cardápio. Volte mais tarde.
        </EmptyState>
      ) : (
        <>
          <div role="search" className="catalog-search">
            <SearchInput
              label="Buscar no cardápio"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Pesquisar..."
            />
          </div>
          <div
            role="tablist"
            aria-label="Categorias do cardápio"
            className="catalog-tabs"
            hidden={Boolean(term)}
          >
            {ids.map((id, index) => (
              <button
                key={id}
                id={`catalog-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={selected === id}
                aria-controls={`catalog-panel-${id}`}
                tabIndex={selected === id ? 0 : -1}
                onClick={(event) => {
                  setCategory(id);
                  event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' });
                }}
                onKeyDown={(event) => {
                  const next =
                    event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? ids.length - 1
                        : event.key === 'ArrowRight'
                          ? (index + 1) % ids.length
                          : event.key === 'ArrowLeft'
                            ? (index + ids.length - 1) % ids.length
                            : null;
                  if (next === null) return;
                  event.preventDefault();
                  setCategory(ids[next]);
                  document.getElementById(`catalog-tab-${ids[next]}`)?.focus();
                }}
              >
                {nameOf(id)}
              </button>
            ))}
          </div>
          <p role="status" className="sr-only">
            {visible.length} produtos encontrados{term ? ' em todas as categorias' : ''}.
          </p>
          <div className="catalog-content">
            {visible.length === 0 ? (
              <EmptyState
                title="Nenhum produto encontrado"
                action={<Button onClick={() => setQuery('')}>Limpar busca</Button>}
              >
                Tente outro termo.
              </EmptyState>
            ) : term ? (
              ids.map((id) => {
                const items = visible.filter((product) => product.categoryId === id);
                return items.length > 0 ? (
                  <CategorySection key={id} name={nameOf(id)} products={items} search />
                ) : null;
              })
            ) : null}
            {ids.map((id) => (
              <div
                key={id}
                role="tabpanel"
                id={`catalog-panel-${id}`}
                aria-labelledby={`catalog-tab-${id}`}
                hidden={Boolean(term) || selected !== id}
              >
                <CategorySection
                  name={nameOf(id)}
                  products={products.filter((product) => product.categoryId === id)}
                />
              </div>
            ))}
          </div>
        </>
      )}
      {count > 0 && (
        <a
          href="#/carrinho"
          className="catalog-order-bar"
          aria-label={`Fechar pedido e ir para o carrinho, ${count} itens`}
        >
          <span className="catalog-order-badge" aria-hidden="true">
            🛒 {count}
          </span>
          <span>Fechar Pedido</span>
        </a>
      )}
    </div>
  );
}
