/**
 * Coordena o cadastro de acesso e a gravação do perfil, com validação e aceite dos termos.
 */
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../app/AuthProvider';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Checkbox } from '../../components/ui/Checkbox';
import { Feedback } from '../../components/ui/Feedback';
import { createProfile } from '../../services/account-service';
import { saveAddress } from '../../services/address-service';
import { lookupPostalCode } from '../../services/postal-code-service';
import { sessionErrors } from '../../services/auth-service';
import {
  maskPhone,
  maskPostalCode,
  safeAuthRedirect,
  strongPassword,
  validBirthDate,
} from '../../utils/auth-forms';
import { AuthHeading, PasswordInput } from '../../components/auth/AuthFields';

const titles = ['Dados pessoais', 'Contato', 'Endereço', 'Credenciais', 'Consentimentos'];
export function RegisterPage() {
  const auth = useAuth();
  const redirect = safeAuthRedirect(
    new URLSearchParams(window.location.hash.split('?')[1]).get('redirect'),
  );
  const [step, setStep] = useState(0);
  const [values, setValues] = useState({
    name: '',
    birthDate: '',
    phone: '',
    postalCode: '',
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [postalBusy, setPostalBusy] = useState(false);
  const [postalNotice, setPostalNotice] = useState('');
  const [created, setCreated] = useState(false);
  const [complete, setComplete] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const postalRequest = useRef<AbortController | null>(null);
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('legend')?.focus();
  }, [step]);
  useEffect(() => () => postalRequest.current?.abort(), []);
  function change(key: keyof typeof values, value: string) {
    if (key === 'postalCode') {
      postalRequest.current?.abort();
      setPostalBusy(false);
      setPostalNotice('');
    }
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
    setError('');
  }
  async function lookup() {
    postalRequest.current?.abort();
    if (values.postalCode.replace(/\D/g, '').length !== 8) return;
    const controller = new AbortController();
    postalRequest.current = controller;
    setPostalBusy(true);
    setPostalNotice('Consultando CEP…');
    try {
      const result = await lookupPostalCode(values.postalCode, controller.signal);
      if (!controller.signal.aborted) {
        setValues((current) => ({ ...current, ...result }));
        setPostalNotice('Endereço encontrado. Confira os dados e informe o número.');
      }
    } catch {
      if (!controller.signal.aborted)
        setPostalNotice(
          'CEP não encontrado ou serviço indisponível. Confira o CEP e preencha o endereço manualmente.',
        );
    } finally {
      if (!controller.signal.aborted) setPostalBusy(false);
    }
  }
  function validate() {
    const next: Record<string, string> = {};
    if (step === 0) {
      if (values.name.trim().length < 3 || values.name.trim().split(/\s+/).length < 2)
        next.name = 'Informe nome e sobrenome.';
      if (!validBirthDate(values.birthDate))
        next.birthDate = 'Informe uma data válida, não futura, com idade mínima de 5 anos.';
    }
    if (step === 1 && !/^\d{10,11}$/.test(values.phone.replace(/\D/g, '')))
      next.phone = 'Telefone inválido. Ex: (22) 99999-9999';
    if (step === 2) {
      if (!/^\d{8}$/.test(values.postalCode.replace(/\D/g, ''))) next.postalCode = 'CEP inválido.';
      for (const key of ['street', 'number', 'neighborhood', 'city'] as const)
        if (!values[key].trim()) next[key] = 'Preencha este campo.';
      if (!/^[A-Z]{2}$/.test(values.state)) next.state = 'Informe a UF com duas letras.';
    }
    if (step === 3) {
      const validation = sessionErrors(values);
      if (validation.email) next.email = validation.email;
      if (!strongPassword(values.password))
        next.password = 'A senha não atende aos requisitos abaixo.';
      if (!values.confirmPassword || values.password !== values.confirmPassword)
        next.confirmPassword = 'As senhas não coincidem.';
    }
    if (step === 4) {
      if (!terms) next.terms = 'Aceite os Termos de Uso.';
      if (!privacy) next.privacy = 'Aceite a Política de Privacidade.';
    }
    setErrors(next);
    if (Object.keys(next).length)
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
    return !Object.keys(next).length;
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !validate()) return;
    if (step < 4) {
      setStep(step + 1);
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (!created) {
        await auth.register(values);
        setCreated(true);
      }
      await createProfile(auth.getToken, {
        name: values.name,
        phone: values.phone.replace(/\D/g, ''),
        birthDate: values.birthDate,
        marketing,
        acceptTerms: true,
      });
      await saveAddress(
        auth.getToken,
        {
          recipient: values.name.trim(),
          postalCode: values.postalCode.replace(/\D/g, ''),
          street: values.street.trim(),
          number: values.number.trim(),
          complement: values.complement.trim(),
          neighborhood: values.neighborhood.trim(),
          city: values.city.trim(),
          state: values.state,
        },
        { isPrimary: true },
      );
      setComplete(true);
    } catch {
      setError(
        created || auth.session
          ? 'Sua conta foi criada, mas não foi possível concluir o perfil ou endereço. Tente salvar novamente; não é necessário criar outra conta.'
          : 'Não foi possível concluir o cadastro. Se sua conta já foi criada, entre para completar seu perfil.',
      );
    } finally {
      setBusy(false);
    }
  }
  function field(key: keyof typeof values, label: string, extra = {}) {
    return (
      <Input
        label={label}
        name={key}
        value={values[key]}
        error={errors[key]}
        onChange={(event) => change(key, event.target.value)}
        {...extra}
      />
    );
  }
  if (complete)
    return (
      <div className="auth-page">
        <AuthHeading
          title="Conta criada!"
          subtitle="Seu cadastro e endereço principal foram salvos."
        />
        <a className="auth-link" href={`#${redirect}`}>
          Continuar
        </a>
      </div>
    );
  return (
    <div className="auth-page">
      <AuthHeading
        title="Crie sua conta"
        subtitle="Cadastre-se para aproveitar todos os benefícios da lanchonete."
      />
      <p aria-live="polite">Passo {step + 1} de 5</p>
      <progress
        className="w-full accent-brand"
        value={step + 1}
        max={5}
        aria-label="Progresso do cadastro"
      />
      {error && <Feedback tone="error" title={error} />}
      <form ref={form} noValidate onSubmit={submit} className="space-y-5">
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <legend tabIndex={-1} className="mb-4 text-lg font-bold">
            {titles[step]}
          </legend>
          {step === 0 && (
            <>
              {field('name', 'Nome completo', { autoComplete: 'name', maxLength: 150 })}
              {field('birthDate', 'Data de nascimento', { type: 'date', autoComplete: 'bday' })}
            </>
          )}
          {step === 1 &&
            field('phone', 'Telefone / WhatsApp', {
              type: 'tel',
              inputMode: 'tel',
              autoComplete: 'tel',
              maxLength: 15,
              onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                change('phone', maskPhone(event.target.value)),
            })}
          {step === 2 && (
            <>
              {field('postalCode', 'CEP', {
                inputMode: 'numeric',
                autoComplete: 'postal-code',
                maxLength: 9,
                onBlur: () => void lookup(),
                onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                  change('postalCode', maskPostalCode(event.target.value)),
              })}
              <Button
                type="button"
                variant="secondary"
                loading={postalBusy}
                onClick={() => void lookup()}
              >
                Consultar CEP
              </Button>
              <p role="status" className="text-sm text-muted">
                {postalNotice}
              </p>
              {field('street', 'Rua', { autoComplete: 'address-line1', maxLength: 150 })}
              {field('number', 'Número', { maxLength: 20 })}
              {field('complement', 'Complemento (opcional)', {
                autoComplete: 'address-line2',
                maxLength: 150,
              })}
              {field('neighborhood', 'Bairro', { maxLength: 100 })}
              {field('city', 'Cidade', { autoComplete: 'address-level2', maxLength: 100 })}
              {field('state', 'UF', {
                autoComplete: 'address-level1',
                maxLength: 2,
                onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                  change('state', event.target.value.toUpperCase()),
              })}
            </>
          )}
          {step === 3 && (
            <>
              {field('email', 'E-mail', {
                type: 'email',
                autoComplete: 'email',
                inputMode: 'email',
              })}
              <PasswordInput
                label="Senha"
                strength
                autoComplete="new-password"
                value={values.password}
                error={errors.password}
                onChange={(event) => change('password', event.target.value)}
              />
              <PasswordInput
                label="Confirmar senha"
                autoComplete="new-password"
                value={values.confirmPassword}
                error={errors.confirmPassword}
                onChange={(event) => change('confirmPassword', event.target.value)}
              />
            </>
          )}
          {step === 4 && (
            <>
              <Checkbox
                label="Li e aceito os Termos de Uso"
                checked={terms}
                error={errors.terms}
                onChange={(event) => setTerms(event.target.checked)}
              />
              <a
                className="auth-link inline-flex min-h-11 items-center"
                href="#/termos-de-uso"
                target="_blank"
                rel="noopener noreferrer"
              >
                Ler Termos de Uso (abre em nova aba)
              </a>
              <Checkbox
                label="Li e aceito a Política de Privacidade (LGPD)"
                checked={privacy}
                error={errors.privacy}
                onChange={(event) => setPrivacy(event.target.checked)}
              />
              <a
                className="auth-link inline-flex min-h-11 items-center"
                href="#/politica-de-privacidade"
                target="_blank"
                rel="noopener noreferrer"
              >
                Ler Política de Privacidade (abre em nova aba)
              </a>
              <Checkbox
                label="Quero receber promoções e novidades por WhatsApp e e-mail (opcional)"
                checked={marketing}
                onChange={(event) => setMarketing(event.target.checked)}
              />
            </>
          )}
        </fieldset>
        <div className="flex flex-wrap gap-3">
          {step > 0 && (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setStep(step - 1);
                setErrors({});
              }}
            >
              Voltar
            </Button>
          )}
          <Button type="submit" loading={busy} loadingLabel="Salvando cadastro…">
            {step === 4 ? (created ? 'Tentar salvar novamente' : 'Criar conta') : 'Avançar'}
          </Button>
        </div>
      </form>
      <a className="auth-link" href={`#/login?redirect=${encodeURIComponent(redirect)}`}>
        Já tenho conta
      </a>
    </div>
  );
}
