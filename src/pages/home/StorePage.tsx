import { useState } from 'react';
import { useStore } from '../../app/StoreProvider';
import { StoreInformation } from '../../components/layout/StoreInformation';
import { SearchInput } from '../../components/ui/SearchInput';
import { money } from '../../utils/money';
import { formatCurrency } from '../../utils/format-currency';

export function StorePage({ delivery = false }: { delivery?: boolean }) {
  const store = useStore();
  const [query, setQuery] = useState('');
  if (store.status !== 'ready') return <StoreInformation />;
  const { settings, areas } = store.data;
  const visible = areas.filter((area) =>
    `${area.neighborhood} ${area.city}`
      .toLocaleLowerCase('pt-BR')
      .includes(query.toLocaleLowerCase('pt-BR')),
  );
  return (
    <div className="space-y-6">
      <h1 tabIndex={-1} className="font-display text-4xl font-bold">
        {delivery ? 'Área de Entrega' : 'Localização'}
      </h1>
      {delivery ? (
        <>
          <SearchInput
            label="Buscar bairro"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar bairro…"
          />
          <ul className="divide-y divide-white/10">
            {visible.map((area) => (
              <li key={area.id} className="flex justify-between gap-4 py-4">
                <span>
                  {area.neighborhood} — {area.city}
                </span>
                <strong>{formatCurrency(money(area.fee))}</strong>
              </li>
            ))}
          </ul>
          {!visible.length && <p>Nenhum bairro encontrado.</p>}
        </>
      ) : (
        <>
          <p>{settings.address || 'Endereço não informado.'}</p>
          {settings.address && (
            <a
              className="inline-flex min-h-12 items-center rounded-full bg-brand px-6 font-bold"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Como chegar
            </a>
          )}
        </>
      )}
    </div>
  );
}
