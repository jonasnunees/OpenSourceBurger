/**
 * Permite escolher ou preencher o endereço usado para a entrega desta compra.
 */
import { readGuest, guestErrors } from '../../services/guest-service';
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../app/StoreProvider';
import { readCart } from '../../services/cart-service';
import {
  deliveryArea,
  evaluateFulfillment,
  readFulfillment,
  saveFulfillment,
  validAddress,
} from '../../services/fulfillment-service';
import { readAddressDraft, saveAddressDraft } from '../../services/purchase-draft-service';
import type { Address } from '../../types/address';
import { getAddresses } from '../../services/address-service';
import type { ApiToken } from '../../services/api-client';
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
export function DeliveryAddressPage({ token }: { token?: ApiToken }) {
  const store = useStore();
  const guest = readGuest();
  const identification = guestErrors(guest);
  const [cart, setCart] = useState(readCart);
  const [selection, setSelection] = useState(readFulfillment);
  const [address, setAddress] = useState(() => readAddressDraft() ?? selection.address ?? blank);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState<(Address & { isPrimary: boolean })[]>([]);
  const [savedError, setSavedError] = useState('');
  const addressTouched = useRef(readAddressDraft() !== null);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    getAddresses(token, controller.signal).then(
      (rows) => {
        if (!controller.signal.aborted) {
          const addresses = rows.map((row) => ({
            ...row.data,
            id: row.id,
            isPrimary: row.isPrimary,
          }));
          setSaved(addresses);
          if (!addressTouched.current) {
            const previouslySelected = addresses.find((item) => item.id === selection.address?.id);
            const primary = addresses.find((item) => item.isPrimary);
            if (previouslySelected) setAddress(previouslySelected);
            else if (!validAddress(selection.address)) setAddress(primary ?? blank);
          }
        }
      },
      () => {
        if (!controller.signal.aborted)
          setSavedError(
            'Não foi possível carregar os endereços salvos. Preencha um endereço abaixo.',
          );
      },
    );
    return () => controller.abort();
  }, [selection.address, token]);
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
    addressTouched.current = true;
    setAddress(next);
    setNotice('');
    try {
      saveAddressDraft(next);
      setError('');
    } catch {
      setError('Não foi possível salvar o endereço nesta aba. Tente novamente.');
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
    <div className="purchase-page space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Endereço de entrega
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
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!result.ready || selection.modality !== 'delivery') return;
          try {
            saveFulfillment(current);
            setSelection(current);
            setError('');
            window.location.hash = '/finalizar-pedido-entrega';
          } catch {
            setError('Não foi possível salvar o endereço. Tente novamente.');
          }
        }}
      >
        <h2 className="text-xl font-bold">Endereço de entrega</h2>
        {savedError && <Feedback tone="error" title={savedError} />}
        {token && (
          <div className="space-y-2">
            <fieldset className="space-y-3">
              <legend className="mb-3 text-xl font-bold">Escolha um endereço</legend>
              {saved.map((item) => (
                <label key={item.id} className="purchase-modality">
                  <input
                    type="radio"
                    name="saved-address"
                    checked={address.id === item.id}
                    onChange={() => edit(item)}
                  />
                  <span>
                    <strong>
                      {item.street}, {item.number}
                    </strong>
                    <small>
                      {item.neighborhood}, {item.city}/{item.state}
                      {item.isPrimary ? ' — Padrão' : ''}
                    </small>
                    {!deliveryArea(store.data, item) && <small>Fora da área de entrega</small>}
                  </span>
                </label>
              ))}
            </fieldset>
            <Button variant="secondary" onClick={() => edit(blank)}>
              Preencher outro endereço
            </Button>
            <a href="#/editar-endereco?checkout=1" className="purchase-primary">
              Cadastrar Novo Endereço
            </a>
            <a href="#/enderecos?checkout=1" className="text-sm text-brand underline">
              Gerenciar endereços da conta
            </a>
          </div>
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
          <Input
            label="Ponto de referência (opcional)"
            maxLength={200}
            value={address.reference ?? ''}
            onChange={(event) => edit({ ...address, reference: event.target.value })}
          />
        </div>
        {!store.data.areas.length && (
          <Feedback tone="warning" title="Nenhuma área de entrega disponível" />
        )}
        <p className="text-sm text-muted">
          Entrega em aproximadamente {store.data.settings.deliveryMinutes} minutos. A taxa depende
          da área selecionada.
        </p>
        <Button type="submit" disabled={!result.ready || selection.modality !== 'delivery'}>
          Avançar
        </Button>
      </form>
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
      <a href="#/modalidade" className="inline-block py-3 text-brand underline">
        Voltar à escolha de modalidade
      </a>
    </div>
  );
}
