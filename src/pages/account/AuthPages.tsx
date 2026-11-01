/**
 * Reúne as telas de entrada, recuperação de senha, redefinição de senha e visão geral da conta.
 */
import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Feedback } from '../../components/ui/Feedback';
import { Input } from '../../components/ui/Input';
import { Checkbox } from '../../components/ui/Checkbox';
import { useAuth } from '../../app/AuthProvider';
import { readRecoveryToken, clearRecoveryToken } from '../../services/recovery-link';
import { sessionErrors } from '../../services/auth-service';
import { createProfile, getProfile } from '../../services/account-service';
import { AuthHeading, PasswordInput } from '../../components/auth/AuthFields';
import { safeAuthRedirect, strongPassword } from '../../utils/auth-forms';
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
  return safeAuthRedirect(route, defaultPath);
}

export function LoginPage() {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [guestNoticeOpen, setGuestNoticeOpen] = useState(false);
  const { params } = getHashQuery();
  const [redirect] = useState(() => safeAuthRedirect(params.get('redirect')));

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
    <div className="auth-page">
      <AuthHeading
        title="Bem-vindo à Lanchonete"
        subtitle="Faça login para aproveitar nossos benefícios"
      />
      {params.get('senha') === 'redefinida' && (
        <Feedback
          tone="success"
          title="Sua senha foi redefinida com sucesso. Entre com a nova senha."
        />
      )}
      {auth.authError && <Feedback tone="error" title={auth.authError} />}
      {error && <Feedback tone="error" title={error} />}
      <form
        noValidate
        onSubmit={submit}
        className="space-y-4 rounded-2xl border border-line bg-surface p-6"
      >
        <Input
          label="E-mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <PasswordInput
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
      {[
        '/pedido-visitante',
        '/modalidade',
        '/endereco-de-entrega',
        '/finalizar-pedido',
        '/finalizar-pedido-entrega',
      ].includes(redirect.split('?')[0]) && (
        <Button variant="ghost" onClick={() => setGuestNoticeOpen(true)}>
          Continuar como visitante
        </Button>
      )}
      <Modal
        open={guestNoticeOpen}
        onClose={() => setGuestNoticeOpen(false)}
        title="Você vai perder pontos de fidelidade!"
        description="Clientes cadastrados acumulam pontos nos pedidos concluídos e podem consultar os prêmios do programa. Resgate um prêmio ao finalizar seu pedido para recebê-lo junto com os produtos."
        footer={
          <>
            <Button variant="secondary" onClick={() => setGuestNoticeOpen(false)}>
              Voltar ao login
            </Button>
            <Button
              onClick={() => {
                setGuestNoticeOpen(false);
                window.location.hash = `/pedido-visitante?redirect=${encodeURIComponent(redirect)}`;
              }}
            >
              Seguir como visitante
            </Button>
          </>
        }
      >
        <p>Deseja seguir com o pedido como visitante?</p>
      </Modal>
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
        <a
          href={`#/cadastro?redirect=${encodeURIComponent(redirect)}`}
          className="text-brand underline"
        >
          Criar conta
        </a>
        <a
          href={`#/recuperar-senha?redirect=${encodeURIComponent(redirect)}`}
          className="text-brand underline"
        >
          Esqueci a senha
        </a>
      </div>
    </div>
  );
}

export { RegisterPage } from './RegisterPage';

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
    const formErrors = sessionErrors({ email });
    if (formErrors.email) {
      setError(formErrors.email);
      return;
    }
    setBusy(true);
    try {
      const result = await auth.recoverPassword({
        email,
        redirectUrl: new URL(
          '#/redefinir-senha?redirect=' + encodeURIComponent(getRedirectPath()),
          window.location.href,
        ).toString(),
      });
      setNotice(result.message);
      setEmail('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível enviar o link.');
    } finally {
      setBusy(false);
    }
  }

  if (notice)
    return (
      <div className="auth-page">
        <AuthHeading
          title="E-mail enviado!"
          subtitle="Se o endereço informado estiver cadastrado, você receberá as instruções em instantes. Verifique também a caixa de spam."
        />
        <a className="auth-link" href={`#/login?redirect=${encodeURIComponent(getRedirectPath())}`}>
          Voltar para o login
        </a>
      </div>
    );

  return (
    <div className="auth-page">
      <AuthHeading
        title="Esqueci minha senha"
        subtitle="Informe seu e-mail abaixo para iniciar a redefinição da senha"
      />
      {notice && <Feedback tone="success" title={notice} />}
      {error && <Feedback tone="error" title={error} />}
      <form
        noValidate
        onSubmit={submit}
        className="space-y-4 rounded-2xl border border-line bg-surface p-6"
      >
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
      <a href={`#/login?redirect=${encodeURIComponent(getRedirectPath())}`} className="auth-link">
        Voltar para o login
      </a>
    </div>
  );
}

export function ResetPasswordPage() {
  const auth = useAuth();
  const [token] = useState(readRecoveryToken);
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
    if (!strongPassword(password) || formErrors.password || formErrors.confirmPassword) {
      setError(
        formErrors.password ||
          formErrors.confirmPassword ||
          'A senha não atende aos requisitos abaixo.',
      );
      return;
    }
    setBusy(true);
    try {
      const result = await auth.resetPassword({ token, password, confirmPassword });
      clearRecoveryToken();
      setNotice(result.message);
      setTimeout(() => {
        window.location.hash =
          '/login?senha=redefinida&redirect=' + encodeURIComponent(getRedirectPath());
      }, 400);
    } catch {
      setError(
        'Não foi possível redefinir a senha. O link pode ter expirado ou já ter sido utilizado. Solicite um novo link.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (!token)
    return (
      <div className="auth-page">
        <AuthHeading
          title="Link inválido ou expirado"
          subtitle="Este link de redefinição de senha não é mais válido. Solicite um novo link."
        />
        <a
          className="auth-link"
          href={`#/recuperar-senha?redirect=${encodeURIComponent(getRedirectPath())}`}
        >
          Solicitar novo link
        </a>
      </div>
    );
  return (
    <div className="auth-page">
      <AuthHeading title="Nova senha" subtitle="Escolha uma nova senha para sua conta" />
      {notice && <Feedback tone="success" title={notice} />}
      {error && <Feedback tone="error" title={error} />}
      <form
        noValidate
        onSubmit={submit}
        className="space-y-4 rounded-2xl border border-line bg-surface p-6"
      >
        <PasswordInput
          strength
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <PasswordInput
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
      <a
        className="auth-link"
        href={`#/recuperar-senha?redirect=${encodeURIComponent(getRedirectPath())}`}
      >
        Solicitar novo link
      </a>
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
        <a href={`#/login?redirect=${encodeURIComponent(getRedirectPath())}`} className="auth-link">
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
        <p className="text-sm text-muted">Olá, {profile?.name ?? session.name}</p>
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
          <h2 className="text-xl font-bold">Acessos da minha conta</h2>
          <p>Telefone: {profile.phone ?? 'Não informado'}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <a href="#/meus-dados" className="auth-link">
              Meus dados
            </a>
            <a href="#/programa-fidelidade?tab=meus-pontos" className="auth-link">
              Meus pontos
            </a>
            <a href="#/meus-cupons" className="auth-link">
              Meus Cupons
            </a>
            <a href="#/recuperar-senha" className="auth-link">
              Alterar senha
            </a>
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
          <a
            className="auth-link inline-flex min-h-11 items-center"
            href="#/termos-de-uso"
            target="_blank"
            rel="noopener noreferrer"
          >
            Ler Termos de Uso (abre em nova aba)
          </a>
          <a
            className="auth-link inline-flex min-h-11 items-center"
            href="#/politica-de-privacidade"
            target="_blank"
            rel="noopener noreferrer"
          >
            Ler Política de Privacidade (abre em nova aba)
          </a>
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
        <p className="text-sm text-muted">A exclusão de conta ainda não está disponível.</p>
        <Button
          variant="secondary"
          onClick={async () => {
            try {
              await auth.logout();
              window.location.hash = '/';
            } catch (reason) {
              setError(
                reason instanceof Error
                  ? reason.message
                  : 'Não foi possível sair. Tente novamente.',
              );
            }
          }}
        >
          Sair
        </Button>
      </div>
    </div>
  );
}

export const getAccountRedirect = getRedirectPath;
