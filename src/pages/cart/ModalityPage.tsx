/**
 * Permite escolher entrega, retirada ou consumo no local de acordo com os dados atuais da loja.
 */
import { useState } from 'react';
import { useStore } from '../../app/StoreProvider';
import { useCart } from '../../components/catalog/useCart';
import { readFulfillment, saveFulfillment } from '../../services/fulfillment-service';
import type { Modality } from '../../services/fulfillment-service';
import { Button } from '../../components/ui/Button';
import { Feedback } from '../../components/ui/Feedback';
import { StoreIcon } from '../../components/layout/StoreIcon';
import { safeAuthRedirect } from '../../utils/auth-forms';

const choices = [
  { mode: 'delivery', label: 'Entrega em domicílio', icon: 'bike' },
  { mode: 'pickup', label: 'Retirar no local', icon: 'store' },
  { mode: 'local', label: 'Consumir no local', icon: 'user' },
] as const;
export function ModalityPage() {
  const redirect = new URLSearchParams(window.location.hash.split('?')[1]).get('redirect');
  const store = useStore();
  const cart = useCart();
  const [selection, setSelection] = useState(readFulfillment);
  const [error, setError] = useState('');
  if (store.status !== 'ready')
    return (
      <Feedback
        tone="warning"
        title="Carregando modalidades"
        action={
          store.status === 'error' ? (
            <Button onClick={store.retry}>Tentar novamente</Button>
          ) : undefined
        }
      />
    );
  const closed = !store.data.settings.isOpen || !store.data.settings.acceptingOrders;
  const blocked =
    closed ||
    !cart.items.length ||
    !selection.modality ||
    !store.data.settings.modalities.includes(selection.modality);
  function choose(modality: Modality) {
    try {
      const next = { ...selection, modality };
      saveFulfillment(next);
      setSelection(next);
      setError('');
    } catch {
      setError('Não foi possível salvar a modalidade. Tente novamente.');
    }
  }
  return (
    <div className="purchase-page space-y-6">
      <h1 tabIndex={-1} className="purchase-heading">
        Como deseja receber?
      </h1>
      {closed && <Feedback tone="warning" title="A loja não está recebendo pedidos agora." />}
      {!cart.items.length && <Feedback tone="warning" title="Seu carrinho está vazio." />}
      {error && <Feedback tone="error" title={error} />}
      <fieldset className="space-y-3">
        <legend className="mb-4 text-xl font-bold">Escolha uma opção para prosseguir:</legend>
        {choices.map(({ mode, label, icon }) => (
          <label key={mode} className="purchase-modality">
            <input
              type="radio"
              name="modality"
              checked={selection.modality === mode}
              disabled={!store.data.settings.modalities.includes(mode)}
              onChange={() => choose(mode)}
            />
            <StoreIcon name={icon} />
            <span>
              <strong>{label}</strong>
              <small>
                Tempo médio:{' '}
                {mode === 'delivery'
                  ? store.data.settings.deliveryMinutes
                  : store.data.settings.pickupMinutes}{' '}
                min
              </small>
              {mode === 'delivery' && <small>Taxa de entrega: a calcular</small>}
              {!store.data.settings.modalities.includes(mode) && <small>Indisponível</small>}
            </span>
          </label>
        ))}
      </fieldset>
      <Button
        disabled={blocked}
        onClick={() => {
          if (!blocked)
            window.location.hash = safeAuthRedirect(
              redirect,
              selection.modality === 'delivery' ? '/endereco-de-entrega' : '/finalizar-pedido',
            );
        }}
      >
        Avançar
      </Button>
      <a
        href={
          redirect
            ? `#/pedido-visitante?redirect=${encodeURIComponent(redirect)}`
            : '#/pedido-visitante'
        }
        className="purchase-back"
      >
        Voltar para identificação
      </a>
    </div>
  );
}
