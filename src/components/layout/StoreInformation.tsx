/**
 * Apresenta as informações da loja obtidas pelo contexto compartilhado.
 * Enquanto os dados não chegam, mostra uma indicação de carregamento ou de erro.
 */
import { useStore } from '../../app/StoreProvider';
import { Feedback, LoadingState } from '../ui/Feedback';

const weekdays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const modes = { delivery: 'Entrega', pickup: 'Retirada', local: 'Consumo no local' };

export function StoreInformation() {
  const store = useStore();
  if (store.status === 'loading') return <LoadingState label="Carregando informações da loja…" />;
  if (store.status === 'error')
    return (
      <Feedback
        tone="error"
        title="Não foi possível carregar as informações da loja."
        action={
          <button type="button" className="font-bold underline" onClick={store.retry}>
            Tentar novamente
          </button>
        }
      />
    );
  const { settings, hours } = store.data;
  return (
    <section aria-label="Informações da loja" className="space-y-3 border-t border-white/10 p-5">
      <h2 className="font-display text-2xl font-bold">{settings.name}</h2>
      <p>{settings.isOpen ? 'Aberta para pedidos' : 'Fechada para pedidos'}</p>
      <p>Telefone: {settings.phone?.trim() || 'Não informado'}</p>
      <p>Endereço: {settings.address?.trim() || 'Não informado'}</p>
      <p>
        Modalidades:{' '}
        {settings.modalities.map((mode) => modes[mode]).join(', ') || 'Nenhuma disponível'}
      </p>
      <p>Horários ({settings.timeZone})</p>
      {hours.length ? (
        <ul>
          {hours.map((hour) => (
            <li key={hour.weekday}>
              {weekdays[hour.weekday]}:{' '}
              {hour.enabled
                ? `${hour.opensAt.slice(0, 5)} às ${hour.closesAt.slice(0, 5)}${hour.closesAt < hour.opensAt ? ' do dia seguinte' : ''}`
                : 'Fechada'}
            </li>
          ))}
        </ul>
      ) : (
        <p>Horários não informados.</p>
      )}
    </section>
  );
}
