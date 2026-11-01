/**
 * Apresenta o programa de fidelidade, o saldo do cliente e os prêmios disponíveis.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useAuth } from '../../app/AuthProvider';
import { useStore } from '../../app/StoreProvider';
import { getLoyaltyBalance } from '../../services/loyalty-service';
import { Feedback, LoadingState } from '../../components/ui/Feedback';
import { Button } from '../../components/ui/Button';
import { StoreIcon } from '../../components/layout/StoreIcon';

const tabs = [
  { id: 'premios', label: 'Prêmios' },
  { id: 'meus-pontos', label: 'Meus pontos' },
  { id: 'regulamento', label: 'Regulamento' },
];
function subscribe(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}
function readTab() {
  const tab = new URLSearchParams(window.location.hash.split('?')[1]).get('tab');
  return tabs.some((item) => item.id === tab) ? tab! : 'premios';
}
function PointsPanel() {
  const auth = useAuth();
  const store = useStore();
  const [balance, setBalance] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!auth.ready || !auth.session) return;
    const controller = new AbortController();
    getLoyaltyBalance(auth.getToken, controller.signal).then(
      (value) => {
        if (!controller.signal.aborted) setBalance(value);
      },
      (reason: unknown) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error ? reason.message : 'Não foi possível consultar seus pontos.',
          );
      },
    );
    return () => controller.abort();
  }, [auth.ready, auth.session, auth.getToken, attempt]);
  if (!auth.ready) return <LoadingState label="Verificando sua sessão…" />;
  if (!auth.session)
    return (
      <div className="loyalty-login">
        <p>Faça login para ver os seus pontos.</p>
        <a
          className="loyalty-login-button"
          href="#/login?redirect=%2Fprograma-fidelidade%3Ftab%3Dmeus-pontos"
        >
          <StoreIcon name="user" />
          Faça login ou cadastre-se
        </a>
      </div>
    );
  if (error)
    return (
      <Feedback
        tone="error"
        title={error}
        action={
          <Button
            onClick={() => {
              setError('');
              setBalance(null);
              setAttempt((value) => value + 1);
            }}
          >
            Tentar novamente
          </Button>
        }
      />
    );
  if (balance === null) return <LoadingState label="Carregando seus pontos…" />;
  const rewards =
    store.status === 'ready'
      ? (store.data.rewards?.filter((reward) => reward.requiredPoints <= balance) ?? [])
      : [];
  return (
    <div className="loyalty-points-content">
      <div className="loyalty-summary">
        <p>Pontos disponíveis</p>
        <strong className="loyalty-summary-value">{balance.toLocaleString('pt-BR')}</strong>
      </div>
      {balance <= 0 ? (
        <p>Você ainda não tem pontos.</p>
      ) : store.status === 'ready' && rewards.length === 0 ? (
        <p>Você ainda não tem pontos suficientes para trocar por um prêmio.</p>
      ) : rewards.length > 0 ? (
        <>
          <h2 className="loyalty-rules-heading">Prêmios alcançáveis com seus pontos</h2>
          <RewardList rewards={rewards} />
        </>
      ) : null}
      {store.status === 'loading' ? (
        <LoadingState label="Carregando prêmios…" />
      ) : store.status === 'error' ? (
        <Feedback
          tone="error"
          title="Não foi possível carregar os prêmios."
          action={<Button onClick={store.retry}>Tentar novamente</Button>}
        />
      ) : null}
      <p>
        Escolha um prêmio ao finalizar seu pedido para recebê-lo junto com os produtos. Você pode
        resgatar um prêmio por pedido. Os pontos são descontados na confirmação e devolvidos se o
        pedido for cancelado.
      </p>
    </div>
  );
}
function rewardEmoji(name: string) {
  const text = name.toLocaleLowerCase('pt-BR');
  const symbols = [
    ['batata', '🍟'],
    ['picolé', '🍦'],
    ['sorvete', '🍨'],
    ['açaí', ''],
    ['paçoca', '🍬'],
    ['refrigerante', '🥤'],
    ['coca', '🥤'],
    ['copo', '☕'],
    ['cobertura', '🍫'],
    ['fone', '🎧'],
    ['caixa de som', '🔊'],
  ];
  return symbols.find(([word]) => text.includes(word))?.[1] ?? '🍔';
}
function RewardList({
  rewards,
}: {
  rewards: { id: string; name: string; requiredPoints: number }[];
}) {
  return (
    <ul className="loyalty-rewards" aria-label="Prêmios">
      <>
        {rewards.map((reward) => (
          <li key={reward.id} className="loyalty-reward">
            <span aria-hidden="true" className="loyalty-thumbnail">
              {rewardEmoji(reward.name)}
            </span>
            <div className="loyalty-reward-info">
              <p className="loyalty-reward-name">{reward.name}</p>
              <p className="loyalty-reward-points">
                {reward.requiredPoints.toLocaleString('pt-BR')} PONTOS
              </p>
            </div>
          </li>
        ))}
      </>
    </ul>
  );
}
export function LoyaltyPage() {
  const store = useStore();
  const activeTab = useSyncExternalStore(subscribe, readTab);
  const [search, setSearch] = useState('');
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  function selectTab(index: number) {
    window.location.hash = `/programa-fidelidade?tab=${tabs[index].id}`;
  }
  const rewards =
    store.status === 'ready'
      ? (store.data.rewards?.filter((reward) =>
          reward.name.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')),
        ) ?? [])
      : [];
  const dataAvailable =
    store.status === 'ready' &&
    Array.isArray(store.data.rewards) &&
    Array.isArray(store.data.categories) &&
    store.data.categories.every((category) => Number.isInteger(category.pointsPerReal));
  return (
    <div className="loyalty-page">
      <div role="tablist" aria-label="Seções do Programa de Fidelidade" className="loyalty-tabs">
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            id={`loyalty-tab-${tab.id}`}
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`loyalty-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className="loyalty-tab"
            onClick={() => selectTab(index)}
            onKeyDown={(event) => {
              const next =
                event.key === 'ArrowRight'
                  ? (index + 1) % tabs.length
                  : event.key === 'ArrowLeft'
                    ? (index + tabs.length - 1) % tabs.length
                    : event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? tabs.length - 1
                        : null;
              if (next !== null) {
                event.preventDefault();
                selectTab(next);
                buttons.current[next]?.focus();
              }
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <section
          key={tab.id}
          hidden={activeTab !== tab.id}
          id={`loyalty-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`loyalty-tab-${tab.id}`}
          tabIndex={0}
          className={`loyalty-panel loyalty-panel-${tab.id}`}
        >
          {tab.id === 'meus-pontos' ? (
            activeTab === tab.id && <PointsPanel />
          ) : store.status === 'loading' ? (
            <LoadingState label="Carregando programa de fidelidade…" />
          ) : !dataAvailable ? (
            <Feedback
              tone="error"
              title="Não foi possível carregar o programa de fidelidade."
              action={<Button onClick={store.retry}>Tentar novamente</Button>}
            />
          ) : tab.id === 'premios' ? (
            <>
              <div className="loyalty-search">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <label className="sr-only" htmlFor="reward-search">
                  Pesquisar prêmios
                </label>
                <input
                  id="reward-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Pesquisar..."
                  autoComplete="off"
                  className="loyalty-search-input"
                />
              </div>
              {rewards.length ? (
                <RewardList rewards={rewards} />
              ) : (
                <p className="loyalty-empty" role="status">
                  Nenhum prêmio encontrado.
                </p>
              )}
            </>
          ) : (
            <>
              <p className="loyalty-rules-intro">
                Com o nosso programa de fidelidade você ganha pontos de acordo com o valor dos
                produtos do seu pedido. Cada categoria de produto possui uma pontuação. Confira a
                tabela abaixo:
              </p>
              <table className="loyalty-table">
                <caption className="sr-only">Pontuação por categoria de produto</caption>
                <thead className="sr-only">
                  <tr>
                    <th scope="col">Categoria</th>
                    <th scope="col" className="p-2">
                      Pontuação
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {store.status === 'ready' &&
                    store.data.categories?.map((category) => (
                      <tr
                        key={category.id}
                        data-highlight={category.pointsPerReal === 2 || undefined}
                      >
                        <th scope="row">{category.name}</th>
                        <td className="p-2">
                          R$ 1 = {category.pointsPerReal}{' '}
                          {category.pointsPerReal === 1 ? 'ponto' : 'pontos'}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              <h2 className="loyalty-rules-heading">Regulamento</h2>
              <p>🎉 Agora tem fidelidade aqui na loja!</p>
              <p>Cada pedido concluído acumula pontos para alcançar brindes.</p>
              <p className="loyalty-rules-highlight">
                Para concorrer, é indispensável realizar o cadastro, garantindo que os pontos sejam
                devidamente contabilizados.
              </p>
              <p>
                Os pontos são arredondados para baixo por item, considerando o valor dos produtos e
                sua quantidade. O desconto de cupom não reduz essa base e a taxa de entrega não gera
                pontos. Pedidos pendentes e pedidos de visitantes não pontuam. Pedidos cancelados
                têm seus pontos estornados.
              </p>
              <p>
                Escolha um prêmio ao finalizar seu pedido para recebê-lo junto com os produtos. Você
                pode resgatar um prêmio por pedido. Os pontos são descontados na confirmação e
                devolvidos se o pedido for cancelado.
              </p>
            </>
          )}
        </section>
      ))}
    </div>
  );
}
