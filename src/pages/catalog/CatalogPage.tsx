import { useEffect, useState } from 'react';
import { useStore } from '../../app/StoreProvider';
import { CategorySection } from '../../components/catalog/CategorySection';
import { SearchInput } from '../../components/ui/SearchInput';
import { Checkbox } from '../../components/ui/Checkbox';
import { Button } from '../../components/ui/Button';
import { EmptyState, Feedback, LoadingState } from '../../components/ui/Feedback';
import { getProducts } from '../../services/catalog-service';
import type { Product } from '../../types/product';
import { CartSummary } from '../../components/catalog/CartSummary';

type CatalogState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; products: Product[] };
const categoryNames: Record<string, string> = {
  gelados: 'Gelados',
  artesanais: 'Artesanais',
  tradicionais: 'Tradicionais',
  batatas: 'Batatas',
  bebidas: 'Bebidas',
  sorvetes: 'Sorvetes',
  picoles: 'Picolés',
  'picoles-kibon': 'Kibon',
  doces: 'Doces',
  promotions: 'Promoções',
};
function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');
}

export function CatalogPage() {
  const store = useStore();
  const [state, setState] = useState<CatalogState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [availableOnly, setAvailableOnly] = useState(true);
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
  const nameOf = (id: string) =>
    configured.find((item) => item.id === id)?.name ?? categoryNames[id] ?? id;
  const term = normalize(query.trim());
  // A busca global preserva o comportamento do cardápio anterior.
  const visible = products.filter(
    (product) =>
      (!availableOnly || product.available) &&
      (term
        ? normalize(`${product.name} ${product.description}`).includes(term)
        : !category || product.categoryId === category),
  );
  function clearFilters() {
    setQuery('');
    setCategory('');
    setAvailableOnly(true);
  }
  return (
    <div className="space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Cardápio
      </h1>
      <CartSummary />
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
          <div role="search">
            <SearchInput
              label="Buscar no cardápio"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Pesquisar produtos…"
            />
          </div>
          <Checkbox
            label="Somente produtos disponíveis"
            checked={availableOnly}
            onChange={(event) => setAvailableOnly(event.target.checked)}
          />
          {!term && (
            <div aria-label="Filtrar por categoria" className="flex gap-2 overflow-x-auto pb-2">
              {['', ...ids].map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={category === id}
                  onClick={() => setCategory(id)}
                  className="min-h-12 shrink-0 rounded-lg border border-line px-4 font-bold aria-pressed:border-brand aria-pressed:bg-brand/15 aria-pressed:text-brand"
                >
                  {id ? nameOf(id) : 'Todas'}
                </button>
              ))}
            </div>
          )}
          <p role="status" className="text-sm text-muted">
            {visible.length} {visible.length === 1 ? 'produto encontrado' : 'produtos encontrados'}
            {term ? ' em todas as categorias' : ''}.
          </p>
          {visible.length === 0 ? (
            <EmptyState
              title="Nenhum produto encontrado"
              action={<Button onClick={clearFilters}>Limpar busca e filtros</Button>}
            >
              Tente outro termo ou outra categoria.
            </EmptyState>
          ) : (
            ids.map((id) => {
              const items = visible.filter((product) => product.categoryId === id);
              return items.length > 0 ? (
                <CategorySection key={id} name={nameOf(id)} products={items} />
              ) : null;
            })
          )}
        </>
      )}
    </div>
  );
}
