/**
 * Reúne campos e títulos usados nas telas de acesso à conta, incluindo a exibição dos requisitos de senha.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Input } from '../../components/ui/Input';
import type { InputProps } from '../../components/ui/Input';
import { passwordRequirements } from '../../utils/auth-forms';
import logo from '../../assets/images/logo.webp';

export function AuthHeading({ title, subtitle }: { title: string; subtitle: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [title]);
  return (
    <header className="space-y-3 text-center">
      <img src={logo} alt="" width={52} height={52} className="mx-auto" />
      <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold">
        {title}
      </h1>
      <p className="text-sm text-muted">{subtitle}</p>
    </header>
  );
}
export function PasswordInput({ strength = false, ...props }: InputProps & { strength?: boolean }) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const requirements = passwordRequirements(String(props.value ?? ''));
  const score = requirements.filter(([, met]) => met).length;
  return (
    <div className="space-y-2">
      <Input {...props} id={id} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        className="min-h-11 text-sm text-brand underline"
        aria-controls={id}
        aria-pressed={visible}
        onClick={() => setVisible(!visible)}
      >
        {visible ? 'Ocultar' : 'Mostrar'} {props.label.toLowerCase()}
      </button>
      {strength && (
        <>
          <progress
            className="w-full accent-brand"
            value={score}
            max={5}
            aria-label="Força da senha"
          />
          <p className="text-sm">
            Força: {['Não informada', 'Fraca', 'Fraca', 'Regular', 'Boa', 'Forte'][score]}
          </p>
          <ul className="space-y-1 text-sm" aria-label="Requisitos da senha">
            {requirements.map(([label, met]) => (
              <li key={label} className={met ? 'text-success' : 'text-muted'}>
                {met ? '✓' : '○'} {label}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
