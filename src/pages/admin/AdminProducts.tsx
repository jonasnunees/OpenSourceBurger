import { useId, useState } from 'react';
import { SearchInput } from '../../components/ui/SearchInput';

type Row = Record<string, unknown>;
function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');
}

export function AdminProducts({
  rows,
  busy,
  onAvailability,
}: {
  rows: Row[];
  busy: boolean;
  onAvailability: (row: Row) => void;
}) {
  const [query, setQuery] = useState('');
  const categoryId = useId();
  const [category, setCategory] = useState('');
  const categories = [
    ...new Map(
      rows.map((row) => [
        String(row.categoryId ?? 'uncategorized'),
        String(row.categoryName ?? 'Sem categoria'),
      ]),
    ).entries(),
  ];
  const term = normalize(query.trim());
  const visible = rows.filter(
    (row) =>
      (!category || String(row.categoryId ?? 'uncategorized') === category) &&
      normalize(String(row.name)).includes(term),
  );
  return (
    <>
      <section className="admin-card admin-product-filters" aria-label="Filtros do cardápio">
        <SearchInput
          label="Buscar produto"
          placeholder="Digite o nome do produto"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="admin-product-category-field">
          <label htmlFor={categoryId}>Categoria</label>
          <select
            id={categoryId}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">Todas as categorias</option>
            {categories.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <p role="status">
          {visible.length} {visible.length === 1 ? 'produto encontrado' : 'produtos encontrados'}
        </p>
        {(query || category) && (
          <button
            onClick={() => {
              setQuery('');
              setCategory('');
            }}
          >
            Limpar filtros
          </button>
        )}
      </section>
      {categories.map(([id, name]) => {
        const products = visible.filter((row) => String(row.categoryId ?? 'uncategorized') === id);
        return (
          products.length > 0 && (
            <section className="admin-product-category" key={id} aria-label={name}>
              <h3>
                {name} <span>({products.length})</span>
              </h3>
              {products.map((row) => (
                <article className="admin-card" key={String(row.id)}>
                  <h4>{String(row.name)}</h4>
                  <p>{row.available ? 'Disponível' : 'Esgotado'}</p>
                  <button
                    disabled={busy}
                    aria-label={`${row.available ? 'Marcar esgotado' : 'Disponibilizar'}: ${String(row.name)}`}
                    onClick={() => onAvailability(row)}
                  >
                    {row.available ? 'Marcar esgotado' : 'Disponibilizar'}
                  </button>
                </article>
              ))}
            </section>
          )
        );
      })}
      {!busy && !visible.length && (
        <div className="admin-empty">
          <h3>Nenhum produto encontrado</h3>
          <p>
            {rows.length
              ? 'Tente outro nome ou limpe os filtros.'
              : 'Nenhum produto cadastrado no cardápio.'}
          </p>
        </div>
      )}
    </>
  );
}
