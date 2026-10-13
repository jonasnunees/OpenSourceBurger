import { useRef, useState } from 'react';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Feedback } from '../../components/ui/Feedback';
import {
  formatGuestPhone,
  guestErrors,
  readGuest,
  saveGuest,
  saveGuestDraft,
} from '../../services/guest-service';
import type { Guest } from '../../services/guest-service';
import { safeAuthRedirect } from '../../utils/auth-forms';

export function GuestPage() {
  const [guest, setGuest] = useState(readGuest);
  const [touched, setTouched] = useState({ name: false, phone: false });
  const [error, setError] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const errors = guestErrors(guest);
  function edit(next: Guest) {
    setGuest(next);
    try {
      saveGuestDraft(next);
      setError('');
    } catch {
      setError('Não foi possível salvar seus dados nesta aba. Tente novamente antes de continuar.');
    }
  }
  return (
    <div className="purchase-page space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Pedido como visitante
      </h1>
      <p>
        Informe seu nome e telefone para que a loja possa identificar e entrar em contato sobre seu
        pedido. Você pode continuar sem criar uma conta.
      </p>
      {error && <Feedback tone="error" title={error} />}
      <form
        ref={form}
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setTouched({ name: true, phone: true });
          if (errors.name || errors.phone) {
            form.current
              ?.querySelector<HTMLInputElement>(errors.name ? '[name="name"]' : '[name="phone"]')
              ?.focus();
            return;
          }
          try {
            saveGuest(guest);
            const redirect = safeAuthRedirect(
              new URLSearchParams(window.location.hash.split('?')[1]).get('redirect'),
              '/modalidade',
            );
            window.location.hash = [
              '/modalidade',
              '/endereco-de-entrega',
              '/finalizar-pedido',
              '/finalizar-pedido-entrega',
            ].includes(redirect.split('?')[0])
              ? redirect
              : '/modalidade';
          } catch {
            setError('Não foi possível salvar seus dados. Tente novamente.');
          }
        }}
      >
        <Input
          name="name"
          label="Nome"
          autoComplete="name"
          required
          value={guest.name}
          error={touched.name ? errors.name : ''}
          onBlur={() => setTouched((previous) => ({ ...previous, name: true }))}
          onChange={(event) => edit({ ...guest, name: event.target.value })}
        />
        <Input
          name="phone"
          label="Telefone com DDD"
          type="tel"
          autoComplete="tel-national"
          required
          value={formatGuestPhone(guest.phone)}
          hint="Exemplo: (11) 99999-9999"
          error={touched.phone ? errors.phone : ''}
          onBlur={() => setTouched((previous) => ({ ...previous, phone: true }))}
          onChange={(event) =>
            edit({ ...guest, phone: event.target.value.replace(/\D/g, '').slice(0, 11) })
          }
        />
        <Button type="submit">Avançar</Button>
      </form>
      <aside className="purchase-loyalty" role="note">
        <strong>Você vai perder pontos de fidelidade!</strong>
        <p>
          Clientes cadastrados acumulam pontos nos pedidos concluídos e podem consultar os prêmios
          do programa. O resgate ainda não está disponível nesta versão.
        </p>
      </aside>
      <a href="#/cadastro?redirect=%2Fmodalidade" className="purchase-back">
        Quero criar uma conta
      </a>
      <a href="#/carrinho" className="inline-block py-3 text-brand underline">
        Voltar ao carrinho
      </a>
    </div>
  );
}
