import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Feedback } from '../../components/ui/Feedback';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../app/AuthProvider';
import { sessionErrors } from '../../services/auth-service';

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
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
        <a href="#/cadastro" className="text-brand underline">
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
      window.location.hash = '/minha-conta';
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
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { params } = getHashQuery();
    const token = params.get('token') || 'reset-token';
    if (!token || token === 'reset-token') return;
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    const { params } = getHashQuery();
    const token = params.get('token') || 'reset-token';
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
        <Button type="submit" loading={busy} loadingLabel="Salvando…">
          Salvar nova senha
        </Button>
      </form>
    </div>
  );
}

export function AccountPage() {
  const auth = useAuth();
  const session = auth.session;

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

  return (
    <div className="space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Minha conta
      </h1>
      <div className="rounded-2xl border border-line bg-surface p-6">
        <p className="text-sm text-muted">Olá, {session.name}</p>
        <p className="mt-2 font-bold">{session.email}</p>
      </div>
      <a
        href="#/enderecos"
        className="inline-flex min-h-12 items-center rounded-lg border border-line px-5 py-3 font-bold text-brand"
      >
        Gerenciar endereços
      </a>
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
