/**
 * Apresenta a entrada da loja e os atalhos para iniciar a navegação e a compra.
 */
import { useState } from 'react';
import { useStore } from '../../app/StoreProvider';
import { StoreInformation } from '../../components/layout/StoreInformation';
import { StoreIcon } from '../../components/layout/StoreIcon';
import { Modal } from '../../components/ui/Modal';
import logo from '../../assets/images/logo.webp';

const weekdays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export function HomePage() {
  const store = useStore();
  const [hoursOpen, setHoursOpen] = useState(false);
  const [closedDismissed, setClosedDismissed] = useState(false);
  const settings = store.status === 'ready' ? store.data.settings : undefined;
  const hours = store.status === 'ready' ? store.data.hours : [];
  const todayIndex = settings
    ? weekdays.indexOf(
        new Intl.DateTimeFormat('pt-BR', { timeZone: settings.timeZone, weekday: 'long' })
          .format(new Date())
          .split('-')[0]
          .replace(/^./, (letter) => letter.toUpperCase()),
      )
    : -1;
  const today = hours.find((hour) => hour.weekday === todayIndex);
  const closedOpen = !!settings && !settings.isOpen && !closedDismissed;
  return (
    <section className="store-hero">
      <div className="store-hero-content">
        <h1 tabIndex={-1} className="sr-only">
          Open Source Burger
        </h1>
        <img
          src={logo}
          alt="Open Source Burger"
          width="250"
          height="88"
          className="store-home-logo"
        />
        <a href="#/cardapio" className="store-order-button">
          <StoreIcon name="chevron" />
          Faça seu pedido online
        </a>
        {settings && (
          <div className="store-info">
            {settings.phone && (
              <p className="store-info-main">
                <StoreIcon name="phone" />
                <a
                  aria-label="Telefone de contato"
                  href={`tel:${settings.phone.replace(/\D/g, '')}`}
                >
                  {settings.phone}
                </a>
              </p>
            )}
            {settings.address && (
              <p className="store-info-main">
                <StoreIcon name="pin" />
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {settings.address}
                </a>
              </p>
            )}
            <div className="store-info-secondary">
              <p>
                <StoreIcon name="bike" />
                {settings.deliveryMinutes} min · tempo estimado de entrega
              </p>
              <p>
                <StoreIcon name="store" />
                {settings.pickupMinutes} min · retirada e consumo no local
              </p>
              <p>
                <StoreIcon name="clock" />
                {today
                  ? today.enabled
                    ? `Atendimento hoje das ${today.opensAt.slice(0, 5)} às ${today.closesAt.slice(0, 5)}${today.closesAt < today.opensAt ? ' do dia seguinte' : ''}`
                    : 'Sem atendimento hoje'
                  : 'Horários de hoje não informados'}
              </p>
            </div>
          </div>
        )}
        <button type="button" className="store-hours-link" onClick={() => setHoursOpen(true)}>
          Confira os horários de atendimento
        </button>
        {store.status !== 'ready' && <StoreInformation />}
        <Modal
          open={hoursOpen}
          onClose={() => setHoursOpen(false)}
          title="Horários de Atendimento"
          className="store-hours-modal"
          footer={
            <button className="store-modal-ok" onClick={() => setHoursOpen(false)}>
              OK
            </button>
          }
        >
          {store.status === 'ready' ? (
            <ul className="store-hours-list">
              {Array.from({ length: 7 }, (_, weekday) => {
                const hour = hours.find((entry) => entry.weekday === weekday);
                return (
                  <li key={weekday}>
                    <span>{weekdays[weekday]}</span>
                    <span>
                      {hour
                        ? hour.enabled
                          ? `${hour.opensAt.slice(0, 5)} às ${hour.closesAt.slice(0, 5)}${hour.closesAt < hour.opensAt ? ' (+1 dia)' : ''}`
                          : 'Fechada'
                        : 'Não informado'}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <StoreInformation />
          )}
        </Modal>
        <Modal
          open={closedOpen}
          onClose={() => setClosedDismissed(true)}
          title="Estamos Fechados"
          className="store-hours-modal"
          footer={
            <button className="store-modal-ok" onClick={() => setClosedDismissed(true)}>
              OK, vou dar uma olhada!
            </button>
          }
        >
          <p className="store-closed-message">
            Nosso delivery está descansando agora, mas você já pode explorar o cardápio e deixar seu
            pedido pronto para quando abrirmos! 🍔
          </p>
          <p className="store-closed-hint">
            {!settings?.acceptingOrders ? (
              'No momento, não estamos recebendo pedidos.'
            ) : today?.enabled ? (
              <>
                Atendimento hoje a partir das <strong>{today.opensAt.slice(0, 5)}</strong>
              </>
            ) : (
              'Confira os horários de atendimento para planejar seu pedido.'
            )}
          </p>
        </Modal>
      </div>
    </section>
  );
}
