import { useCallback, useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { useAuth } from '../../app/AuthProvider';
import { AuthHeading, PasswordInput } from '../../components/auth/AuthFields';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Feedback } from '../../components/ui/Feedback';
import { Modal } from '../../components/ui/Modal';
import { sendApiData } from '../../services/api-client';
import { adminAction } from '../../services/admin-service';
import './admin.css';

type Row = Record<string, unknown>;
type Order = {
  id: string;
  code: string;
  status: string;
  customer_name: string;
  customer_phone: string;
  fulfillment: string;
  address_snapshot: Row | null;
  payment: { method: string };
  notes: string;
  total_cents: number;
  created_at: string;
  data: {
    items: { name: string; quantity: number; notes: string; selections: { name: string }[] }[];
  };
  history: { status: string; reason?: string; created_at: string }[];
};
type Series = { label: string; value: number }[];
type Dashboard = {
  total: number;
  count: number;
  cancelled: number;
  pending: number;
  payments: Series;
  categories: Series;
  days: Series;
};
const statuses: Record<string, string> = {
  pending: 'Pendente',
  preparing: 'Em preparo',
  'out-for-delivery': 'Em entrega',
  completed: 'Concluído',
  cancelled: 'Cancelado',
};
const paymentLabels: Record<string, string> = {
  cash: 'Dinheiro',
  pix: 'Pix',
  'credit-card': 'Crédito',
  'debit-card': 'Débito',
  'at-store': 'Na loja',
};
const money = (n: number) =>
  (n / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
function RevenueChart({ title, rows }: { title: string; rows: Series }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, {
      type: 'bar',
      data: {
        labels: rows.map((r) => paymentLabels[r.label] ?? r.label),
        datasets: [
          {
            label: 'Faturamento (R$)',
            data: rows.map((r) => Number(r.value) / 100),
            backgroundColor: '#e67e22',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#d8d8d8' } } },
        scales: {
          x: { ticks: { color: '#b3b3b3' }, grid: { color: '#ffffff0d' } },
          y: { beginAtZero: true, ticks: { color: '#b3b3b3' }, grid: { color: '#ffffff1a' } },
        },
      },
    });
    return () => chart.destroy();
  }, [rows]);
  return (
    <section className="admin-card">
      <h2>{title}</h2>
      <div className="admin-chart">
        <canvas ref={ref} role="img" aria-label={title} />
      </div>
      <ul>
        {rows.map((r) => (
          <li key={r.label}>
            {paymentLabels[r.label] ?? r.label}: {money(Number(r.value))}
          </li>
        ))}
      </ul>
      {!rows.length && <p>Sem faturamento no período.</p>}
    </section>
  );
}
export function AdminPage() {
  const auth = useAuth();
  const token = auth.session ? auth.getToken : undefined;
  const [checked, setChecked] = useState(false);
  const [role, setRole] = useState('');
  const [tab, setTab] = useState('orders');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [more, setMore] = useState(false);
  const [change, setChange] = useState<{ order: Order; status: string } | null>(null);
  const [reason, setReason] = useState('');
  const [coupon, setCoupon] = useState<Row | null>(null);
  const requestVersion = useRef(0);
  const load = useCallback(async () => {
    const version = ++requestVersion.current;
    setBusy(true);
    setError('');
    try {
      const session = await adminAction<{ role: string }>(token, 'session');
      if (version !== requestVersion.current) return;
      setRole(session.role);
      if (tab === 'orders') {
        const result = await adminAction<Order[]>(token, 'orders', {
          start,
          end,
          status,
          offset,
        });
        if (version !== requestVersion.current) return;
        setOrders(result.slice(0, 50));
        setMore(result.length > 50);
      } else if (tab === 'dashboard') {
        const result = await adminAction<Dashboard>(token, 'dashboard', { start, end });
        if (version === requestVersion.current) setDashboard(result);
      } else {
        const result = await adminAction<Row[]>(token, tab);
        if (version === requestVersion.current) setRows(result);
      }
    } catch (e) {
      if (version === requestVersion.current) {
        if (e instanceof Error && 'status' in e && (e.status === 401 || e.status === 403))
          setRole('');
        setOrders([]);
        setDashboard(null);
        setRows([]);
        setError(
          e instanceof Error && 'status' in e && e.status === 401
            ? ''
            : e instanceof Error
              ? e.message
              : 'Não foi possível carregar.',
        );
      }
    } finally {
      if (version === requestVersion.current) {
        setBusy(false);
        setChecked(true);
      }
    }
  }, [token, tab, start, end, status, offset]);
  useEffect(() => {
    if (auth.ready) void load();
    const version = requestVersion.current;
    return () => {
      requestVersion.current = version + 1;
    };
  }, [auth.ready, auth.session, load]);
  async function mutate(action: string, input: object) {
    setBusy(true);
    setError('');
    try {
      await adminAction(token, action, input);
      setChange(null);
      setCoupon(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar.');
      setBusy(false);
    }
  }
  function period(days: number) {
    const date = new Date(`${today()}T12:00:00-03:00`);
    date.setUTCDate(date.getUTCDate() - days + 1);
    setStart(date.toISOString().slice(0, 10));
    setEnd(today());
    setOffset(0);
  }
  if (!auth.ready || !checked) return <p role="status">Verificando acesso…</p>;
  if (!role)
    return (
      <section className="auth-page">
        <AuthHeading
          title="Entrar na administração"
          subtitle="Acesse com seu usuário e senha da equipe"
        />
        {error && <Feedback tone="error" title={error} />}
        <form
          className="space-y-4 rounded-2xl border border-line bg-surface p-6"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
              await sendApiData(
                '/api/staff-login',
                'POST',
                Object.fromEntries(new FormData(e.currentTarget)),
              );
              await load();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Não foi possível entrar.');
              setBusy(false);
            }
          }}
        >
          <Input
            label="Usuário"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={40}
            disabled={busy}
          />
          <PasswordInput
            label="Senha"
            name="password"
            autoComplete="current-password"
            required
            maxLength={200}
            disabled={busy}
          />
          <Button type="submit" loading={busy} loadingLabel="Entrando…">
            Entrar
          </Button>
        </form>
      </section>
    );
  return (
    <section className="admin">
      <header className="admin-heading">
        <div>
          <span className="admin-kicker">Gestão da loja</span>
          <h1 tabIndex={-1}>Administração</h1>
          <p className="admin-role">
            {role === 'admin'
              ? 'Administrador · acesso total'
              : role === 'employee'
                ? 'Funcionário · operação de pedidos'
                : 'Acesso restrito à equipe'}
          </p>
        </div>
        <button
          className="admin-signout"
          disabled={busy}
          onClick={async () => {
            await sendApiData('/api/staff-login', 'DELETE', {});
            setRole('');
            setTab('orders');
            setOrders([]);
            setRows([]);
            setDashboard(null);
          }}
        >
          Sair da administração
        </button>
      </header>
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}
      {role && (
        <>
          <nav aria-label="Administração">
            {[
              ['orders', 'Pedidos'],
              ...(role === 'admin'
                ? [
                    ['dashboard', 'Dashboard'],
                    ['coupons', 'Cupons'],
                    ['products', 'Cardápio'],
                    ['staff', 'Equipe'],
                    ['audit', 'Histórico'],
                  ]
                : []),
            ].map(([key, label]) => (
              <button
                key={key}
                aria-pressed={tab === key}
                onClick={() => {
                  setTab(key);
                  setRows([]);
                  setOffset(0);
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          {(tab === 'orders' || tab === 'dashboard') && (
            <section className="admin-card admin-filters" aria-label="Filtros do período">
              <h2>Período da consulta</h2>
              <div className="admin-actions">
                <button onClick={() => period(1)}>Hoje</button>
                <button onClick={() => period(7)}>7 dias</button>
                <button onClick={() => period(30)}>30 dias</button>
              </div>
              <div className="admin-fields">
                <label>
                  De
                  <input
                    type="date"
                    value={start}
                    onChange={(e) => {
                      setStart(e.target.value);
                      setOffset(0);
                    }}
                  />
                </label>
                <label>
                  Até
                  <input
                    type="date"
                    value={end}
                    onChange={(e) => {
                      setEnd(e.target.value);
                      setOffset(0);
                    }}
                  />
                </label>
                {tab === 'orders' && (
                  <label>
                    Status
                    <select
                      value={status}
                      onChange={(e) => {
                        setStatus(e.target.value);
                        setOffset(0);
                      }}
                    >
                      <option value="">Todos</option>
                      {Object.entries(statuses).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <small>Datas da loja: Brasília. Até 366 dias por consulta.</small>
            </section>
          )}
          <div className="admin-toolbar">
            <h2>
              {
                (
                  {
                    orders: 'Pedidos',
                    dashboard: 'Visão geral',
                    coupons: 'Cupons',
                    products: 'Cardápio',
                    staff: 'Equipe',
                    audit: 'Histórico',
                  } as Record<string, string>
                )[tab]
              }
            </h2>
            <button disabled={busy} onClick={() => void load()}>
              {busy ? 'Atualizando…' : 'Atualizar'}
            </button>
          </div>
          {busy && <p role="status">Carregando…</p>}
          {tab === 'orders' && (
            <>
              {orders.map((order) => (
                <article
                  className="admin-card admin-order"
                  data-status={order.status}
                  key={order.id}
                >
                  <h2>
                    #{order.code} · {statuses[order.status]}
                  </h2>
                  <p>
                    {new Date(order.created_at).toLocaleString('pt-BR', {
                      timeZone: 'America/Sao_Paulo',
                    })}
                  </p>
                  <p>
                    {order.customer_name} · {order.customer_phone}
                  </p>
                  <p>
                    {order.fulfillment === 'delivery'
                      ? 'Entrega'
                      : order.fulfillment === 'pickup'
                        ? 'Retirada'
                        : 'No local'}{' '}
                    · {paymentLabels[order.payment?.method] ?? order.payment?.method} ·{' '}
                    {money(order.total_cents ?? 0)}
                  </p>
                  {order.address_snapshot && (
                    <p>
                      {Object.values(order.address_snapshot)
                        .filter((v) => typeof v === 'string')
                        .join(' · ')}
                    </p>
                  )}
                  <ul>
                    {order.data.items?.map((item, i) => (
                      <li key={i}>
                        {item.quantity} × {item.name}{' '}
                        {item.selections?.map((s) => s.name).join(', ')} {item.notes}
                      </li>
                    ))}
                  </ul>
                  {order.notes && <p>Observações: {order.notes}</p>}
                  <details>
                    <summary>Histórico</summary>
                    {order.history.map((event, i) => (
                      <p key={i}>
                        {statuses[event.status]} · {event.reason} ·{' '}
                        {new Date(event.created_at).toLocaleString('pt-BR')}
                      </p>
                    ))}
                  </details>
                  {!['completed', 'cancelled'].includes(order.status) && (
                    <div className="admin-actions">
                      {order.status === 'pending' && (
                        <button
                          disabled={busy}
                          onClick={() => setChange({ order, status: 'preparing' })}
                        >
                          Preparar
                        </button>
                      )}
                      {order.status === 'preparing' && order.fulfillment === 'delivery' && (
                        <button
                          disabled={busy}
                          onClick={() => setChange({ order, status: 'out-for-delivery' })}
                        >
                          Saiu para entrega
                        </button>
                      )}
                      <button
                        disabled={busy}
                        onClick={() => setChange({ order, status: 'completed' })}
                      >
                        Concluir
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => {
                          setReason('');
                          setChange({ order, status: 'cancelled' });
                        }}
                      >
                        Cancelar pedido
                      </button>
                    </div>
                  )}
                </article>
              ))}
              {!busy && !orders.length && (
                <div className="admin-empty">
                  <h3>Nenhum pedido neste período</h3>
                  <p>Os pedidos recebidos aparecem aqui. Experimente consultar outro período.</p>
                </div>
              )}
              <div className="admin-actions">
                <button disabled={busy || offset === 0} onClick={() => setOffset(offset - 50)}>
                  Anterior
                </button>
                <button disabled={busy || !more} onClick={() => setOffset(offset + 50)}>
                  Próxima
                </button>
              </div>
            </>
          )}
          {tab === 'dashboard' && dashboard && (
            <>
              <div className="admin-card">
                <h2>Faturamento: {money(Number(dashboard.total))}</h2>
                <p>
                  {dashboard.count} concluídos · {dashboard.pending} em andamento ·{' '}
                  {dashboard.cancelled} cancelados
                </p>
                <p>
                  Ticket médio:{' '}
                  {money(dashboard.count ? Number(dashboard.total) / dashboard.count : 0)}
                </p>
                <small>
                  Pedidos concluídos pela data de criação. Total inclui entrega e desconta cupons.
                  Categorias excluem entrega, rateiam descontos e usam a categoria atual do produto.
                  Cancelar não realiza reembolso financeiro.
                </small>
              </div>
              <RevenueChart title="Evolução diária" rows={dashboard.days} />
              <RevenueChart title="Por pagamento" rows={dashboard.payments} />
              <RevenueChart title="Por categoria" rows={dashboard.categories} />
            </>
          )}
          {tab === 'coupons' && (
            <>
              <button
                onClick={() =>
                  setCoupon({
                    code: '',
                    kind: 'percent',
                    amount: 10,
                    minimum_subtotal_cents: 0,
                    starts_at: new Date().toISOString(),
                    expires_at: new Date(Date.now() + 86400000).toISOString(),
                    per_user_limit: 1,
                    active: true,
                  })
                }
              >
                Criar cupom de 24 horas
              </button>
              {rows.map((row) => (
                <article key={String(row.code)} className="admin-card">
                  <h2>
                    {String(row.code)} · {row.active ? 'Ativo' : 'Desativado'}
                  </h2>
                  <p>Até {new Date(String(row.expires_at)).toLocaleString('pt-BR')}</p>
                  <button onClick={() => setCoupon(row)}>Editar</button>
                </article>
              ))}
            </>
          )}
          {tab === 'products' &&
            rows.map((row) => (
              <article className="admin-card" key={String(row.id)}>
                <h2>{String(row.name)}</h2>
                <button
                  disabled={busy}
                  onClick={() =>
                    void mutate('availability', { id: row.id, available: !row.available })
                  }
                >
                  {row.available ? 'Marcar esgotado' : 'Disponibilizar'}
                </button>
              </article>
            ))}
          {tab === 'staff' && (
            <>
              <p>
                Informe o identificador da conta cadastrada no provedor de login. Use contas
                individuais. Você não pode alterar seu próprio acesso.
              </p>
              <form
                className="admin-card"
                onSubmit={(e) => {
                  e.preventDefault();
                  void mutate('save-staff', Object.fromEntries(new FormData(e.currentTarget)));
                }}
              >
                <label>
                  Identificador da conta
                  <input name="userId" required maxLength={200} />
                </label>
                <label>
                  Permissão
                  <select name="role">
                    <option value="employee">Funcionário</option>
                    <option value="admin">Administrador</option>
                    <option value="remove">Remover acesso</option>
                  </select>
                </label>
                <button disabled={busy}>Salvar acesso</button>
              </form>
              {rows.map((row) => (
                <p className="admin-card" key={String(row.user_id)}>
                  {String(row.user_id)} · {row.role === 'admin' ? 'Administrador' : 'Funcionário'}
                </p>
              ))}
            </>
          )}
          {tab === 'audit' &&
            rows.map((row) => (
              <article className="admin-card" key={String(row.id)}>
                <p>
                  {String(row.action)} · {String(row.actor)}
                </p>
                <p>{new Date(String(row.created_at)).toLocaleString('pt-BR')}</p>
                <pre>{JSON.stringify(row.data, null, 2)}</pre>
              </article>
            ))}
        </>
      )}
      <Modal
        open={!!change}
        onClose={() => {
          if (!busy) setChange(null);
        }}
        title="Atualizar pedido"
      >
        {change && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void mutate('status', {
                id: change.order.id,
                previous: change.order.status,
                status: change.status,
                reason,
              });
            }}
          >
            <p>
              Pedido #{change.order.code}: {statuses[change.status]}?
            </p>
            {change.status === 'cancelled' && (
              <>
                <label>
                  Motivo
                  <textarea
                    required
                    minLength={3}
                    maxLength={300}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <p>O cancelamento não devolve pagamentos automaticamente.</p>
              </>
            )}
            <button disabled={busy}>Confirmar</button>
            {error && <p role="alert">{error}</p>}
          </form>
        )}
      </Modal>
      <Modal
        open={!!coupon}
        onClose={() => {
          if (!busy) setCoupon(null);
        }}
        title="Cupom de desconto"
      >
        {coupon && (
          <form
            className="admin-fields"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              void mutate('save-coupon', {
                ...Object.fromEntries(d),
                start: new Date(String(d.get('start'))).toISOString(),
                end: new Date(String(d.get('end'))).toISOString(),
                active: d.get('active') === 'on',
              });
            }}
          >
            <label>
              Código
              <input
                name="code"
                required
                pattern="[A-Za-z0-9_-]{1,40}"
                defaultValue={String(coupon.code)}
                readOnly={!!coupon.code}
              />
            </label>
            <label>
              Tipo
              <select name="kind" defaultValue={String(coupon.kind)}>
                <option value="percent">Percentual</option>
                <option value="fixed">Valor em centavos</option>
              </select>
            </label>
            {[
              ['amount', 'Desconto', coupon.amount, 1],
              ['minimum', 'Mínimo em centavos', coupon.minimum_subtotal_cents, 0],
              ['maxUses', 'Limite total (vazio = ilimitado)', coupon.max_uses ?? '', 1],
              ['perUser', 'Usos por cliente', coupon.per_user_limit, 1],
            ].map(([name, label, value, min]) => (
              <label key={String(name)}>
                {String(label)}
                <input
                  name={String(name)}
                  type="number"
                  min={Number(min)}
                  required={name !== 'maxUses'}
                  defaultValue={String(value)}
                />
              </label>
            ))}
            {[
              ['start', 'Início', 'starts_at'],
              ['end', 'Término', 'expires_at'],
            ].map(([name, label, key]) => (
              <label key={name}>
                {label} (horário deste aparelho)
                <input
                  type="datetime-local"
                  name={name}
                  required
                  defaultValue={(() => {
                    const d = new Date(String(coupon[key]));
                    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
                      .toISOString()
                      .slice(0, 16);
                  })()}
                />
              </label>
            ))}
            <label>
              <input type="checkbox" name="active" defaultChecked={!!coupon.active} /> Ativo
            </label>
            <button disabled={busy}>Salvar cupom</button>
            {error && <p role="alert">{error}</p>}
          </form>
        )}
      </Modal>
    </section>
  );
}
