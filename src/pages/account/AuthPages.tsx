import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Feedback } from '../../components/ui/Feedback';
import { Input } from '../../components/ui/Input';
import { Checkbox } from '../../components/ui/Checkbox';
import { useAuth } from '../../app/AuthProvider';
import { sessionErrors } from '../../services/auth-service';
import { createProfile, getProfile } from '../../services/account-service';
import type { Profile } from '../../services/account-service';

function getHashQuery() {
  const hash = window.location.hash.replace(/^#/, '');
  const [path, query = ''] = hash.split('?');
  const params = new URLSearchParams(query);
  return { path, params };
}

function getRedirectPath(defaultPath = '/minha-conta') {
  const { params } = getHashQuery();
  const route = params.get('redirect');
  return route && route.startsWith('/') ? route : defaultPath;
}

export function LoginPage() {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { params } = getHashQuery();
  const redirect = params.get('redirect') || '/minha-conta';

  useEffect(() => {
    if (auth.session) {
      const next = redirect.startsWith('/') ? redirect : '/minha-conta';
      window.location.hash = next;
    }
  }, [auth.session, redirect]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const formErrors = sessionErrors({ email, password });
    if (formErrors.email || formErrors.password) {
      setError(formErrors.email || formErrors.password);
      return;
    }
    setBusy(true);
    try {
      await auth.login({ email, password });
      const next = redirect.startsWith('/') ? redirect : '/minha-conta';
      window.location.hash = next;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível entrar na conta.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Entrar na conta
      </h1>
      {auth.authError && <Feedback tone="error" title={auth.authError} />}
      {error && <Feedback tone="error" title={error} />}
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-surface p-6">
        <Input
          label="E-mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Input
          label="Senha"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" loading={busy} loadingLabel="Entrando…">
          Entrar
        </Button>
      </form>
      {redirect === '/modalidade' && (
        <a href="#/pedido-visitante" className="purchase-back">
          Continuar como visitante
        </a>
      )}
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
        <a
          href={`#/cadastro?redirect=${encodeURIComponent(redirect)}`}
          className="text-brand underline"
        >
          Criar conta
        </a>
        <a href="#/recuperar-senha" className="text-brand underline">
          Esqueci a senha
        </a>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const auth = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const formErrors = sessionErrors({ name, email, password, confirmPassword });
    if (formErrors.name || formErrors.email || formErrors.password || formErrors.confirmPassword) {
      setError(
        formErrors.name || formErrors.email || formErrors.password || formErrors.confirmPassword,
      );
      return;
    }
    setBusy(true);
    try {
      await auth.register({ name, email, password });
      window.location.hash = getRedirectPath();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível criar a conta.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Criar conta
      </h1>
      {error && <Feedback tone="error" title={error} />}
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-surface p-6">
        <Input label="Nome" value={name} onChange={(event) => setName(event.target.value)} />
        <Input
          label="E-mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Input
          label="Senha"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Input
          label="Confirmar senha"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
        <Button type="submit" loading={busy} loadingLabel="Criando conta…">
          Criar conta
        </Button>
      </form>
      <a href="#/login" className="text-brand underline">
        Já tenho conta
      </a>
    </div>
  );
}

export function RecoverPasswordPage() {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    const formErrors = sessionErrors({ email, password: '12345678' });
    if (formErrors.email) {
      setError(formErrors.email);
      return;
    }
    setBusy(true);
    try {
      const result = await auth.recoverPassword({
        email,
        redirectUrl: new URL('#/redefinir-senha', window.location.href).toString(),
      });
      setNotice(result.message);
      setEmail('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível enviar o link.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Recuperar senha
      </h1>
      {notice && <Feedback tone="success" title={notice} />}
      {error && <Feedback tone="error" title={error} />}
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-surface p-6">
        <Input
          label="E-mail cadastrado"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Button type="submit" loading={busy} loadingLabel="Enviando…">
          Enviar link
        </Button>
      </form>
      <a href="#/login" className="text-brand underline">
        Voltar para o login
      </a>
    </div>
  );
}

export function ResetPasswordPage() {
  const auth = useAuth();
  const { params } = getHashQuery();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!token) {
      setError('O link de redefinição está inválido ou expirou. Solicite um novo link.');
      return;
    }
    const formErrors = sessionErrors({ password, confirmPassword });
    if (formErrors.password || formErrors.confirmPassword) {
      setError(formErrors.password || formErrors.confirmPassword);
      return;
    }
    setBusy(true);
    try {
      const result = await auth.resetPassword({ token, password, confirmPassword });
      setNotice(result.message);
      setTimeout(() => {
        window.location.hash = '/login?senha=redefinida';
      }, 400);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível redefinir a senha.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Redefinir senha
      </h1>
      {notice && <Feedback tone="success" title={notice} />}
      {error && <Feedback tone="error" title={error} />}
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-surface p-6">
        <Input
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Input
          label="Confirmar nova senha"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
        <Button type="submit" loading={busy} loadingLabel="Salvando…" disabled={!token}>
          Salvar nova senha
        </Button>
      </form>
    </div>
  );
}

export function AccountPage() {
  const auth = useAuth();
  const session = auth.session;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState(session?.name ?? '');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [marketing, setMarketing] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getProfile(auth.getToken, controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return;
        setProfile(result);
        if (result) {
          setName(result.name);
          setPhone(result.phone ?? '');
        }
        setLoading(false);
      },
      (reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : 'Não foi possível carregar o perfil.');
        setLoading(false);
      },
    );
    return () => controller.abort();
  }, [attempt, auth.getToken, session]);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!acceptTerms) {
      setError('Aceite os termos para concluir o cadastro.');
      return;
    }
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const result = await createProfile(auth.getToken, {
        name: name.trim(),
        phone: phone.replace(/\D/g, ''),
        birthDate,
        marketing,
        acceptTerms: true,
      });
      setProfile(result);
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar seu perfil.');
    } finally {
      setSaving(false);
    }
  }

  if (!session) {
    return (
      <div className="space-y-4">
        <Feedback tone="warning" title="Sessão expirada" />
        <a href="#/login" className="text-brand underline">
          Entrar novamente
        </a>
      </div>
    );
  }

  if (loading) return <Feedback tone="warning" title="Carregando os dados da sua conta…" />;

  return (
    <div className="space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Minha conta
      </h1>
      <div className="rounded-2xl border border-line bg-surface p-6">
        <p className="text-sm text-muted">Olá, {session.name}</p>
        <p className="mt-2 font-bold">{session.email}</p>
      </div>
      {error && (
        <Feedback
          tone="error"
          title={error}
          action={
            !profile ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setError('');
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
      {profile ? (
        <section className="space-y-4 rounded-2xl border border-line bg-surface p-6">
          <h2 className="text-xl font-bold">Perfil cadastrado</h2>
          <p>Telefone: {profile.phone ?? 'Não informado'}</p>
          <div className="flex flex-wrap gap-3">
            <a
              href="#/enderecos"
              className="inline-flex min-h-12 items-center rounded-lg border border-line px-5 py-3 font-bold text-brand"
            >
              Gerenciar endereços
            </a>
            <a
              href="#/meus-pedidos"
              className="inline-flex min-h-12 items-center rounded-lg border border-line px-5 py-3 font-bold text-brand"
            >
              Ver meus pedidos
            </a>
          </div>
        </section>
      ) : error ? null : (
        <form
          onSubmit={(event) => void saveProfile(event)}
          className="space-y-4 rounded-2xl border border-line bg-surface p-6"
        >
          <h2 className="text-xl font-bold">Complete seu cadastro</h2>
          <p>Precisamos destes dados para salvar endereços e identificar seus pedidos.</p>
          <Input
            label="Nome completo"
            autoComplete="name"
            maxLength={150}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <Input
            label="Telefone com DDD"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            minLength={10}
            maxLength={11}
            pattern="[0-9]{10,11}"
            required
            value={phone}
            onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 11))}
          />
          <Input
            label="Data de nascimento"
            type="date"
            required
            max={new Date(
              Date.UTC(
                new Date().getUTCFullYear() - 5,
                new Date().getUTCMonth(),
                new Date().getUTCDate(),
              ),
            )
              .toISOString()
              .slice(0, 10)}
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
          />
          <Checkbox
            label="Aceito os termos de uso para criar minha conta."
            checked={acceptTerms}
            onChange={(event) => setAcceptTerms(event.target.checked)}
          />
          <Checkbox
            label="Quero receber novidades e ofertas por e-mail."
            checked={marketing}
            onChange={(event) => setMarketing(event.target.checked)}
          />
          <Button type="submit" loading={saving} loadingLabel="Salvando cadastro…">
            Salvar cadastro
          </Button>
        </form>
      )}
      {saved && (
        <Feedback tone="success" title="Cadastro salvo. Agora você pode cadastrar endereços." />
      )}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => (window.location.hash = '/login')}>Voltar ao login</Button>
        <Button
          variant="secondary"
          onClick={async () => {
            await auth.logout();
            window.location.hash = '/login';
          }}
        >
          Sair
        </Button>
      </div>
    </div>
  );
}

export const getAccountRedirect = getRedirectPath;
