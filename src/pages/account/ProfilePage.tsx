/**
 * Permite consultar e atualizar os dados de perfil do cliente conectado.
 */
import { useEffect, useState } from 'react';
import { useAuth } from '../../app/AuthProvider';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Checkbox } from '../../components/ui/Checkbox';
import { Feedback, LoadingState } from '../../components/ui/Feedback';
import { getProfile, updateProfile } from '../../services/account-service';
import type { Profile } from '../../services/account-service';
import { maskPhone } from '../../utils/auth-forms';

export function ProfilePage() {
  const auth = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getProfile(auth.getToken, controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return;
        setProfile(result);
        setError(result ? '' : 'Complete seu cadastro em Minha conta antes de editar seus dados.');
        setLoading(false);
      },
      (reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          reason instanceof Error ? reason.message : 'Não foi possível carregar seus dados.',
        );
        setLoading(false);
      },
    );
    return () => controller.abort();
  }, [auth.getToken, attempt]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || busy) return;
    const name = profile.name.trim();
    const phone = profile.phone?.replace(/\D/g, '') || null;
    setSaved(false);
    if (
      name.length < 3 ||
      name.length > 150 ||
      !name.includes(' ') ||
      (phone && !/^[0-9]{10,11}$/.test(phone))
    ) {
      setError('Informe nome e sobrenome e um telefone com DDD válido, ou deixe o telefone vazio.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await updateProfile(auth.getToken, {
        name,
        phone,
        marketing: profile.marketing,
      });
      setProfile(result);
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar seus dados.');
    } finally {
      setBusy(false);
    }
  }
  function edit(changes: Partial<Profile>) {
    if (!profile) return;
    setProfile({ ...profile, ...changes });
    setSaved(false);
    setError('');
  }
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Meus dados
      </h1>
      {error && (
        <Feedback
          tone="error"
          title={error}
          action={
            !profile ? (
              <Button
                onClick={() => {
                  setLoading(true);
                  setAttempt((value) => value + 1);
                }}
              >
                Tentar novamente
              </Button>
            ) : undefined
          }
        />
      )}
      {saved && <Feedback tone="success" title="Dados salvos com sucesso!" />}
      {loading ? (
        <LoadingState label="Carregando seus dados…" />
      ) : (
        profile && (
          <form
            noValidate
            onSubmit={(event) => void submit(event)}
            className="space-y-4 rounded-2xl border border-line bg-surface p-5"
          >
            <fieldset disabled={busy} className="min-w-0 space-y-4">
              <Input
                label="Nome completo"
                autoComplete="name"
                required
                maxLength={150}
                value={profile.name}
                onChange={(event) => edit({ name: event.target.value })}
              />
              <Input
                label="E-mail"
                type="email"
                readOnly
                value={auth.session?.email ?? ''}
                hint="O e-mail da sua autenticação não pode ser alterado nesta tela."
              />
              <Input
                label="Telefone com DDD (opcional)"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                maxLength={15}
                value={maskPhone(profile.phone ?? '')}
                onChange={(event) =>
                  edit({ phone: event.target.value.replace(/\D/g, '').slice(0, 11) })
                }
              />
              <Checkbox
                label="Quero receber novidades e ofertas por e-mail."
                checked={profile.marketing}
                onChange={(event) => edit({ marketing: event.target.checked })}
              />
            </fieldset>
            <Button type="submit" loading={busy} loadingLabel="Salvando…">
              Salvar alterações
            </Button>
          </form>
        )
      )}
      <a href="#/minha-conta" className="auth-link">
        Voltar para minha conta
      </a>
    </div>
  );
}
