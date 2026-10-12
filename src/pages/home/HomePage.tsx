import { useState } from 'react';
import { useStore } from '../../app/StoreProvider';
import { StoreInformation } from '../../components/layout/StoreInformation';
import { Modal } from '../../components/ui/Modal';
import logo from '../../assets/images/logo.webp';

export function HomePage() {
  const store = useStore();
  const [hoursOpen, setHoursOpen] = useState(false);
  const settings = store.status === 'ready' ? store.data.settings : undefined;
  return (
    <section className="flex min-h-[calc(100dvh-4.5rem)] items-center justify-center px-5 py-10">
      <div className="w-full max-w-[480px] text-center">
        <h1 tabIndex={-1} className="sr-only">
          Open Source Burger
        </h1>
        <img
          src={logo}
          alt="Open Source Burger"
          width="250"
          height="88"
          className="mx-auto mb-7 h-auto w-[min(82%,250px)] drop-shadow-lg"
        />
        <a
          href="#/cardapio"
          className="flex min-h-14 items-center justify-center gap-3 rounded-full bg-brand px-5 font-display text-xl font-bold tracking-wide uppercase hover:bg-brand-hover"
        >
          <span aria-hidden="true">›</span> Faça seu pedido online
        </a>
        {settings && (
          <div className="mt-8 space-y-5 text-[#f1f1f1]">
            {settings.phone && (
              <p className="text-xl">
                <a href={`tel:${settings.phone.replace(/\D/g, '')}`}>{settings.phone}</a>
              </p>
            )}
            {settings.address && (
              <p className="text-xl">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {settings.address}
                </a>
              </p>
            )}
            <div className="space-y-2 text-sm">
              <p>Entrega em aproximadamente {settings.deliveryMinutes} min</p>
              <p>Retirada em aproximadamente {settings.pickupMinutes} min</p>
              <p>
                {settings.isOpen
                  ? 'Aberta para pedidos'
                  : 'Estamos fechados. Você pode explorar o cardápio.'}
              </p>
            </div>
          </div>
        )}
        <button
          type="button"
          className="mt-8 min-h-11 underline underline-offset-4"
          onClick={() => setHoursOpen(true)}
        >
          Confira os horários de atendimento
        </button>
        {store.status !== 'ready' && <StoreInformation />}
        <Modal open={hoursOpen} onClose={() => setHoursOpen(false)} title="Horários de Atendimento">
          <StoreInformation />
        </Modal>
      </div>
    </section>
  );
}
