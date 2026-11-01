/**
 * Apresenta a localização da loja, o mapa incorporado e o acesso às orientações de trajeto.
 */
import { useStore } from '../../app/StoreProvider';
import { StoreIcon } from '../../components/layout/StoreIcon';
import { STORE_MAP_URL, STORE_ROUTE_URL } from '../home/store-location';

const STORE_ADDRESS = 'Estr. do Boqueirão, Baleia, São Pedro da Aldeia - RJ';

export function LocationPage() {
  const store = useStore();
  const address =
    (store.status === 'ready' && store.data.settings.address?.trim()) || STORE_ADDRESS;
  return (
    <div className="location-page">
      <section className="location-address-section" aria-label="Endereço da loja">
        <address className="location-address">{address}</address>
        {store.status === 'error' && (
          <button type="button" className="min-h-11 px-4 text-sm underline" onClick={store.retry}>
            Tentar novamente
          </button>
        )}
        <a
          className="location-route-button"
          href={STORE_ROUTE_URL}
          aria-label="Traçar rota no mapa com Google Maps (abre em nova aba)"
          target="_blank"
          rel="noopener noreferrer"
        >
          <StoreIcon name="navigation" />
          Traçar rota no mapa
        </a>
      </section>
      <section className="location-map-section" aria-label="Mapa de localização da loja">
        <iframe
          title="Mapa de localização da Open Source Burger em São Pedro da Aldeia"
          src={STORE_MAP_URL}
          className="location-map-frame"
          allowFullScreen
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </section>
    </div>
  );
}
