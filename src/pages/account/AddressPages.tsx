/**
 * Lista endereços salvos e oferece o formulário de criação e edição, incluindo consulta por CEP.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Feedback, LoadingState } from '../../components/ui/Feedback';
import { Modal } from '../../components/ui/Modal';
import { Checkbox } from '../../components/ui/Checkbox';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../app/AuthProvider';
import { lookupPostalCode } from '../../services/postal-code-service';
import { deleteAddress, getAddresses, saveAddress } from '../../services/address-service';
import type { SavedAddress } from '../../services/address-service';
import type { ApiToken } from '../../services/api-client';
import type { Address } from '../../types/address';

const MAX_ADDRESSES = 5;
const emptyAddress: Omit<Address, 'id'> = {
  recipient: '',
  postalCode: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
  reference: '',
};

function addressFromHash() {
  const [, query = ''] = window.location.hash.replace(/^#/, '').split('?');
  return new URLSearchParams(query).get('id') ?? '';
}

function addressLabel(address: Omit<Address, 'id'>) {
  return `${address.street}, ${address.number} — ${address.neighborhood}, ${address.city}/${address.state}`;
}

export function AddressListPage({ token }: { token?: ApiToken }) {
  const checkout = new URLSearchParams(window.location.hash.split('?')[1]).get('checkout') === '1';
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [pendingDelete, setPendingDelete] = useState<SavedAddress | null>(null);
  const [error, setError] = useState('');

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const rows = await getAddresses(token, signal);
        if (!signal?.aborted) setAddresses(rows);
      } catch (reason) {
        if (!signal?.aborted)
          setError(
            reason instanceof Error ? reason.message : 'Não foi possível carregar os endereços.',
          );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  async function makePrimary(address: SavedAddress) {
    if (!token) return;
    setBusyId(address.id);
    setError('');
    try {
      await saveAddress(token, address.data, { id: address.id, isPrimary: true });
      await refresh();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Não foi possível definir o endereço padrão.',
      );
    } finally {
      setBusyId('');
    }
  }

  async function remove(address: SavedAddress) {
    if (!token || address.isPrimary) return;

    setBusyId(address.id);
    setError('');
    try {
      await deleteAddress(token, address.id);
      setPendingDelete(null);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível excluir o endereço.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Meus endereços
      </h1>
      {error && (
        <Feedback
          tone="error"
          title={error}
          action={<Button onClick={() => void refresh()}>Tentar novamente</Button>}
        />
      )}
      {loading ? (
        <LoadingState label="Carregando endereços…" />
      ) : error ? null : (
        <>
          {!addresses.length ? (
            <Feedback title="Nenhum endereço cadastrado">
              Cadastre um endereço para agilizar seus próximos pedidos com entrega.
            </Feedback>
          ) : (
            <ul className="space-y-4">
              {addresses.map((address) => (
                <li
                  key={address.id}
                  className="space-y-4 rounded-xl border border-line bg-surface p-5"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold">{address.data.recipient}</h2>
                      {address.isPrimary && (
                        <span className="rounded-full bg-brand/15 px-3 py-1 text-sm text-brand">
                          Padrão
                        </span>
                      )}
                    </div>
                    <p>{addressLabel(address.data)}</p>
                    <p className="text-sm text-muted">
                      CEP {address.data.postalCode}
                      {address.data.complement ? ` · ${address.data.complement}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <a
                      className="inline-flex min-h-12 items-center rounded-lg border border-line px-5 py-3 font-bold text-brand"
                      href={`#/editar-endereco?id=${encodeURIComponent(address.id)}${checkout ? '&checkout=1' : ''}`}
                    >
                      Editar
                    </a>
                    {!address.isPrimary && (
                      <Button
                        variant="secondary"
                        disabled={busyId !== ''}
                        loading={busyId === address.id}
                        onClick={() => void makePrimary(address)}
                      >
                        Definir como padrão
                      </Button>
                    )}
                    <Button
                      variant="danger"
                      disabled={busyId !== '' || address.isPrimary}
                      loading={busyId === address.id}
                      onClick={() => setPendingDelete(address)}
                      aria-label={`Excluir endereço de ${address.data.recipient}`}
                    >
                      Excluir
                    </Button>
                  </div>
                  {address.isPrimary && (
                    <p className="text-sm text-muted">
                      Para excluir o endereço padrão, defina outro como padrão primeiro.
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
          {addresses.length >= MAX_ADDRESSES ? (
            <Feedback title={`Limite de ${MAX_ADDRESSES} endereços atingido`}>
              Exclua um endereço para cadastrar outro.
            </Feedback>
          ) : (
            <a
              className="inline-flex min-h-12 items-center rounded-lg bg-brand px-5 py-3 font-bold text-page"
              href={checkout ? '#/editar-endereco?checkout=1' : '#/editar-endereco'}
            >
              Novo endereço
            </a>
          )}
        </>
      )}
      <Modal
        open={pendingDelete !== null}
        onClose={() => {
          if (!busyId) setPendingDelete(null);
        }}
        title="Excluir endereço"
        footer={
          <>
            <Button variant="secondary" disabled={!!busyId} onClick={() => setPendingDelete(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={!!busyId}
              onClick={() => {
                if (pendingDelete) void remove(pendingDelete);
              }}
            >
              Excluir endereço
            </Button>
          </>
        }
      >
        <p>Deseja excluir o endereço {pendingDelete ? addressLabel(pendingDelete.data) : ''}?</p>
        {pendingDelete && error && <Feedback tone="error" title={error} />}
      </Modal>
      <a
        href={checkout ? '#/endereco-de-entrega' : '#/minha-conta'}
        className="text-brand underline"
      >
        {checkout ? 'Voltar ao endereço de entrega' : 'Voltar para minha conta'}
      </a>
    </div>
  );
}

export function AddressEditorPage({ token }: { token?: ApiToken }) {
  const checkout = new URLSearchParams(window.location.hash.split('?')[1]).get('checkout') === '1';
  const returnPath = checkout ? '/endereco-de-entrega' : '/enderecos';
  const auth = useAuth();
  const id = addressFromHash();
  const [address, setAddress] = useState<Omit<Address, 'id'>>(emptyAddress);
  const [isPrimary, setIsPrimary] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const postalRequest = useRef<AbortController | null>(null);
  const [postalBusy, setPostalBusy] = useState(false);
  const [postalNotice, setPostalNotice] = useState('');
  useEffect(() => () => postalRequest.current?.abort(), []);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [existingPrimary, setExistingPrimary] = useState(false);
  const [existingCount, setExistingCount] = useState<number | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError('');
    postalRequest.current?.abort();
    setPostalBusy(false);
    setPostalNotice('');
    setAddress(emptyAddress);
    setIsPrimary(false);
    const controller = new AbortController();
    getAddresses(token, controller.signal).then(
      (rows) => {
        if (controller.signal.aborted) return;
        setExistingCount(rows.length);
        if (id) {
          const found = rows.find((item) => item.id === id);
          if (!found) {
            setError('Endereço não encontrado na sua conta.');
          } else {
            setAddress(found.data);
            setIsPrimary(found.isPrimary);
            setExistingPrimary(found.isPrimary);
          }
        } else {
          setIsPrimary(!rows.some((item) => item.isPrimary));
        }
        setLoading(false);
      },
      (reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          reason instanceof Error ? reason.message : 'Não foi possível carregar o endereço.',
        );
        setLoading(false);
      },
    );
    return () => controller.abort();
  }, [id, token]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setBusy(true);
    setError('');
    try {
      await saveAddress(
        token,
        { ...address, state: address.state.trim().toUpperCase() },
        {
          ...(id ? { id } : {}),
          isPrimary,
        },
      );
      window.location.hash = returnPath;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar o endereço.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Carregando endereço…" />;
  if (!id && existingCount === null)
    return (
      <div className="space-y-4">
        <Feedback tone="error" title={error || 'Não foi possível validar seus endereços.'} />
        <Button onClick={() => window.location.reload()}>Tentar novamente</Button>
        <a href="#/enderecos" className="block text-brand underline">
          Voltar para meus endereços
        </a>
      </div>
    );
  if (!id && existingCount !== null && existingCount >= MAX_ADDRESSES)
    return (
      <div className="space-y-4">
        <Feedback title={`Limite de ${MAX_ADDRESSES} endereços atingido`}>
          Exclua um endereço antes de cadastrar outro.
        </Feedback>
        <a href="#/enderecos" className="text-brand underline">
          Voltar para meus endereços
        </a>
      </div>
    );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        {id ? 'Editar endereço' : 'Novo endereço'}
      </h1>
      {error && <Feedback tone="error" title={error} />}
      {!token || (id && !address.recipient && error) ? (
        <a href="#/enderecos" className="text-brand underline">
          Voltar para meus endereços
        </a>
      ) : (
        <form
          className="space-y-4 rounded-2xl border border-line bg-surface p-6"
          onSubmit={(event) => void submit(event)}
        >
          <Input
            label="Destinatário / identificação"
            autoComplete="name"
            maxLength={150}
            required
            value={address.recipient}
            onChange={(event) => setAddress({ ...address, recipient: event.target.value })}
          />
          <Input
            label="CEP"
            inputMode="numeric"
            autoComplete="postal-code"
            pattern="[0-9]{8}"
            maxLength={8}
            required
            value={address.postalCode}
            onChange={(event) => {
              postalRequest.current?.abort();
              setPostalBusy(false);
              setPostalNotice('');
              setAddress({
                ...address,
                postalCode: event.target.value.replace(/\D/g, '').slice(0, 8),
              });
            }}
          />
          <Button
            variant="secondary"
            loading={postalBusy}
            loadingLabel="Consultando CEP…"
            disabled={busy || address.postalCode.length !== 8}
            onClick={async () => {
              postalRequest.current?.abort();
              const controller = new AbortController();
              postalRequest.current = controller;
              setPostalBusy(true);
              setPostalNotice('');
              try {
                const result = await lookupPostalCode(address.postalCode, controller.signal);
                if (!controller.signal.aborted) {
                  setAddress((current) => ({ ...current, ...result }));
                  setPostalNotice('Endereço preenchido. Confira o número e complemento.');
                }
              } catch (reason) {
                if (!controller.signal.aborted)
                  setPostalNotice(
                    reason instanceof Error ? reason.message : 'Preencha o endereço manualmente.',
                  );
              } finally {
                if (!controller.signal.aborted) setPostalBusy(false);
              }
            }}
          >
            Consultar CEP
          </Button>
          {postalNotice && (
            <p role="status" className="text-sm text-muted">
              {postalNotice}
            </p>
          )}
          <Input
            label="Rua"
            autoComplete="address-line1"
            maxLength={200}
            required
            value={address.street}
            onChange={(event) => setAddress({ ...address, street: event.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Número"
              maxLength={20}
              required
              value={address.number}
              onChange={(event) => setAddress({ ...address, number: event.target.value })}
            />
            <Input
              label="Complemento (opcional)"
              autoComplete="address-line2"
              maxLength={200}
              value={address.complement ?? ''}
              onChange={(event) => setAddress({ ...address, complement: event.target.value })}
            />
          </div>
          <Input
            label="Bairro"
            maxLength={150}
            required
            value={address.neighborhood}
            onChange={(event) => setAddress({ ...address, neighborhood: event.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
            <Input
              label="Cidade"
              autoComplete="address-level2"
              maxLength={150}
              required
              value={address.city}
              onChange={(event) => setAddress({ ...address, city: event.target.value })}
            />
            <Input
              label="UF"
              autoComplete="address-level1"
              maxLength={2}
              minLength={2}
              pattern="[A-Za-z]{2}"
              required
              value={address.state}
              onChange={(event) =>
                setAddress({ ...address, state: event.target.value.toUpperCase() })
              }
            />
          </div>
          <Input
            label="Ponto de referência (opcional)"
            maxLength={200}
            value={address.reference ?? ''}
            onChange={(event) => setAddress({ ...address, reference: event.target.value })}
          />
          <Checkbox
            label="Usar como endereço padrão"
            checked={isPrimary}
            onChange={(event) => setIsPrimary(event.target.checked)}
          />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={postalBusy} loading={busy} loadingLabel="Salvando…">
              Salvar endereço
            </Button>
            <Button variant="secondary" onClick={() => (window.location.hash = returnPath)}>
              Cancelar
            </Button>
            {id && (
              <Button
                variant="danger"
                disabled={busy || existingPrimary}
                onClick={() => setDeleteOpen(true)}
              >
                Excluir endereço
              </Button>
            )}
          </div>
        </form>
      )}
      {id && existingPrimary && (
        <p className="text-sm text-muted">
          Para excluir o endereço padrão, defina outro como padrão primeiro.
        </p>
      )}
      <Modal
        open={deleteOpen}
        onClose={() => {
          if (!busy) setDeleteOpen(false);
        }}
        title="Excluir endereço"
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setDeleteOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                if (!token || existingPrimary || busy) return;
                setBusy(true);
                setError('');
                try {
                  await deleteAddress(token, id);
                  window.location.hash = returnPath;
                } catch (reason) {
                  setError(
                    reason instanceof Error
                      ? reason.message
                      : 'Não foi possível excluir o endereço.',
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              Excluir endereço
            </Button>
          </>
        }
      >
        <p>Deseja excluir este endereço?</p>
        {deleteOpen && error && <Feedback tone="error" title={error} />}
      </Modal>
      <p className="text-sm text-muted">Conta: {auth.session?.name}</p>
    </div>
  );
}
