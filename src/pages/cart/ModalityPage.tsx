import { readGuest, guestErrors } from '../../services/guest-service';
import { useEffect, useState } from 'react';
import { useStore } from '../../app/StoreProvider';
import { readCart } from '../../services/cart-service';
import { getApiData } from '../../services/api-client';
import {
  deliveryArea,
  evaluateFulfillment,
  readFulfillment,
  saveFulfillment,
  validAddress,
} from '../../services/fulfillment-service';
import type { Modality } from '../../services/fulfillment-service';
import type { Address } from '../../types/address';
import { calculateOrderTotals } from '../../utils/cart-calculations';
import { money } from '../../utils/money';
import { formatCurrency } from '../../utils/format-currency';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { EmptyState, Feedback } from '../../components/ui/Feedback';

const blank: Address = {
  id: '',
  recipient: '',
  postalCode: '',
  street: '',
  number: '',
  neighborhood: '',
  city: '',
  state: '',
  complement: '',
};
const labels: Record<Modality, string> = {
  delivery: 'Entrega em domicílio',
  pickup: 'Retirar no local',
  local: 'Consumir no local',
};

export function ModalityPage({ token }: { token?: string }) {
  const store = useStore();
  const guest = readGuest();
  const identification = guestErrors(guest);
  const [cart, setCart] = useState(readCart);
  const [selection, setSelection] = useState(readFulfillment);
  const [address, setAddress] = useState(() => selection.address ?? blank);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState<Address[]>([]);
  const [savedError, setSavedError] = useState('');
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    getApiData<{ id: string; data: Address }[]>('/api/addresses', token, controller.signal).then(
      (rows) => {
        if (!controller.signal.aborted)
          setSaved(rows.map((row) => ({ ...row.data, id: row.id })).filter(validAddress));
      },
      () => {
        if (!controller.signal.aborted)
          setSavedError(
            'Não foi possível carregar os endereços salvos. Preencha um endereço abaixo.',
          );
      },
    );
    return () => controller.abort();
  }, [token]);
  useEffect(() => {
    const refresh = () => {
      setCart(readCart());
      setNotice('');
    };
    window.addEventListener('osb-cart-change', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('osb-cart-change', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  function edit(next: Address) {
    setAddress(next);
    setNotice('');
  }
  function choose(modality: Modality) {
    try {
      const next = { modality, address: selection.address };
      saveFulfillment(next);
      setSelection(next);
      setError('');
      setNotice('');
    } catch {
      setError('Não foi possível salvar a modalidade. Tente novamente.');
    }
  }
  if (store.status === 'loading')
    return <Feedback tone="warning" title="Carregando modalidades e áreas de entrega" />;
  if (store.status === 'error')
    return (
      <Feedback
        tone="error"
        title="Não foi possível carregar a loja"
        action={<Button onClick={store.retry}>Tentar novamente</Button>}
      />
    );
  if (!cart.items.length)
    return (
      <EmptyState
        title="Seu carrinho está vazio"
        action={
          <a href="#/cardapio" className="text-brand underline">
            Explorar cardápio
          </a>
        }
      >
        Adicione produtos antes de escolher a modalidade.
      </EmptyState>
    );
  const area = deliveryArea(store.data, address);
  const canonicalAddress = area
    ? { ...address, neighborhood: area.neighborhood, city: area.city, state: area.state }
    : address;
  const current = {
    ...selection,
    address: validAddress(canonicalAddress) ? canonicalAddress : null,
  };
  const result = evaluateFulfillment(store.data, current);
  const totals = calculateOrderTotals(cart.items, result.fee);
  return (
    <div className="space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Modalidade do pedido
      </h1>
      {!identification.name && !identification.phone && (
        <p>
          Pedido de {guest.name} · {guest.phone}.{' '}
          <a href="#/pedido-visitante" className="text-brand underline">
            Editar identificação
          </a>
        </p>
      )}
      {error && <Feedback tone="error" title={error} />}
      <fieldset className="space-y-3">
        <legend className="mb-3 text-xl font-bold">Como deseja receber?</legend>
        {(Object.keys(labels) as Modality[]).map((mode) => (
          <label
            key={mode}
            className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4"
          >
            <input
              type="radio"
              name="modality"
              checked={selection.modality === mode}
              disabled={!store.data.settings.modalities.includes(mode)}
              onChange={() => choose(mode)}
            />
            <span>
              {labels[mode]} —{' '}
              {mode === 'delivery'
                ? store.data.settings.deliveryMinutes
                : store.data.settings.pickupMinutes}{' '}
              min{!store.data.settings.modalities.includes(mode) && ' (indisponível)'}
            </span>
          </label>
        ))}
      </fieldset>
      {selection.modality === 'delivery' ? (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!result.ready) return;
            try {
              saveFulfillment(current);
              setSelection(current);
              setError('');
              setNotice(
                'Modalidade e endereço confirmados. Pagamento disponível na próxima etapa da migração.',
              );
            } catch {
              setError('Não foi possível salvar o endereço. Tente novamente.');
            }
          }}
        >
          <h2 className="text-xl font-bold">Endereço de entrega</h2>
          {savedError && <Feedback tone="error" title={savedError} />}
          {token && (
            <Select
              label="Endereços salvos"
              value={address.id}
              onChange={(event) =>
                edit(saved.find((item) => item.id === event.target.value) ?? blank)
              }
            >
              <option value="">Preencher outro endereço</option>
              {saved.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.street}, {item.number} — {item.neighborhood}, {item.city}/{item.state}
                  {!deliveryArea(store.data, item) && ' — Fora da área de entrega'}
                </option>
              ))}
            </Select>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="CEP"
              inputMode="numeric"
              autoComplete="postal-code"
              pattern="[0-9]{8}"
              maxLength={9}
              required
              value={address.postalCode}
              onChange={(event) =>
                edit({ ...address, postalCode: event.target.value.replace(/\D/g, '').slice(0, 8) })
              }
            />
            <Input
              label="Rua"
              autoComplete="address-line1"
              maxLength={200}
              required
              value={address.street}
              onChange={(event) => edit({ ...address, street: event.target.value })}
            />
            <Input
              label="Número"
              maxLength={20}
              required
              value={address.number}
              onChange={(event) => edit({ ...address, number: event.target.value })}
            />
            <Input
              label="Complemento (opcional)"
              autoComplete="address-line2"
              maxLength={200}
              value={address.complement ?? ''}
              onChange={(event) => edit({ ...address, complement: event.target.value })}
            />
            <Select
              label="Área de entrega: bairro, cidade e UF"
              required
              value={area?.id ?? ''}
              onChange={(event) => {
                const chosen = store.data.areas.find((item) => item.id === event.target.value);
                edit({
                  ...address,
                  neighborhood: chosen?.neighborhood ?? '',
                  city: chosen?.city ?? '',
                  state: chosen?.state ?? '',
                });
              }}
            >
              <option value="">Selecione a área atendida</option>
              {store.data.areas.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.neighborhood} — {item.city}/{item.state} ({formatCurrency(money(item.fee))})
                </option>
              ))}
            </Select>
          </div>
          {!store.data.areas.length && (
            <Feedback tone="warning" title="Nenhuma área de entrega disponível" />
          )}
          <p className="text-sm text-muted">
            Entrega em aproximadamente {store.data.settings.deliveryMinutes} minutos. A taxa depende
            da área selecionada.
          </p>
          <Button type="submit" disabled={!result.ready}>
            Confirmar endereço de entrega
          </Button>
        </form>
      ) : (
        selection.modality && (
          <section className="space-y-2" aria-label="Informações de retirada">
            <h2 className="text-xl font-bold">{labels[selection.modality]}</h2>
            <p>
              {store.data.settings.address ??
                'Entre em contato com a loja para confirmar o endereço de retirada.'}
            </p>
            <p>
              Preparo estimado: {store.data.settings.pickupMinutes} minutos. Sem taxa de entrega.
              Pagamento no estabelecimento.
            </p>
            <Button
              disabled={!result.ready}
              onClick={() =>
                setNotice(
                  'Modalidade confirmada. Pagamento disponível na próxima etapa da migração.',
                )
              }
            >
              Confirmar modalidade
            </Button>
          </section>
        )
      )}
      <section
        aria-label="Resumo do pedido"
        aria-live="polite"
        className="space-y-3 rounded-xl border border-line bg-surface p-5"
      >
        <h2 className="text-xl font-bold">Resumo do pedido</h2>
        <p>Subtotal: {formatCurrency(totals.subtotal)}</p>
        <p>
          Taxa de entrega:{' '}
          {selection.modality === 'delivery' && !area
            ? 'A definir'
            : formatCurrency(totals.deliveryFee)}
        </p>
        <p className="text-xl font-bold">
          {selection.modality === 'delivery' && !area ? 'Total parcial' : 'Total'}:{' '}
          {formatCurrency(totals.total)}
        </p>
        {result.error && <p className="text-warning">{result.error}</p>}
        <p role="status">{notice}</p>
      </section>
      <a href="#/carrinho" className="inline-block py-3 text-brand underline">
        Voltar à revisão do pedido
      </a>
    </div>
  );
}
