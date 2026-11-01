/**
 * Apresenta informações de atendimento e das áreas de entrega a partir das configurações da loja.
 */
import { useState } from 'react';
import { useStore } from '../../app/StoreProvider';
import { StoreInformation } from '../../components/layout/StoreInformation';
import { SearchInput } from '../../components/ui/SearchInput';
import { Select } from '../../components/ui/Select';
import { StoreIcon } from '../../components/layout/StoreIcon';
import { money } from '../../utils/money';
import { formatCurrency } from '../../utils/format-currency';

export function StorePage() {
  const store = useStore();
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  if (store.status !== 'ready')
    return (
      <div className="space-y-6">
        <h1 tabIndex={-1} className="font-display text-4xl font-bold">
          Área de Entrega
        </h1>
        <StoreInformation />
      </div>
    );
  const { areas } = store.data;
  const cities = [...new Set(areas.map((area) => `${area.city}/${area.state}`))].sort(
    (first, second) => first.localeCompare(second, 'pt-BR'),
  );
  const selectedCity = cities.includes(city) ? city : (cities[0] ?? '');
  const visible = areas
    .filter((area) => `${area.city}/${area.state}` === selectedCity)
    .filter((area) =>
      area.neighborhood
        .toLocaleLowerCase('pt-BR')
        .includes(query.trim().toLocaleLowerCase('pt-BR')),
    )
    .sort((first, second) => first.neighborhood.localeCompare(second.neighborhood, 'pt-BR'));
  return (
    <div className="space-y-6">
      <h1 tabIndex={-1} className="font-display text-4xl font-bold">
        Área de Entrega
      </h1>

      <>
        <Select
          label="Cidade"
          value={selectedCity}
          onChange={(event) => setCity(event.target.value)}
        >
          {cities.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
        <h2 className="text-xl font-bold">Bairros Atendidos</h2>
        <SearchInput
          label="Buscar bairro"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Pesquisar bairro…"
        />
        <ul
          aria-label="Lista de bairros atendidos e taxas de entrega"
          className="divide-y divide-white/10"
        >
          {visible.map((area) => (
            <li key={area.id} className="flex justify-between gap-4 py-4">
              <span className="flex min-w-0 items-center gap-3 break-words">
                <StoreIcon name="pin" />
                {area.neighborhood}
              </span>
              <strong className="shrink-0 whitespace-nowrap text-brand">
                {formatCurrency(money(area.fee))}
              </strong>
            </li>
          ))}
        </ul>
        <p role="status" className="text-muted">
          {!areas.length
            ? 'Nenhum bairro atendido no momento.'
            : !visible.length
              ? `Nenhum bairro encontrado para “${query}”.`
              : `${visible.length} ${visible.length === 1 ? 'bairro encontrado' : 'bairros encontrados'}.`}
        </p>
      </>
    </div>
  );
}
