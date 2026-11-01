/**
 * Informa que o endereço solicitado não corresponde a uma tela disponível e oferece retorno à navegação.
 */
export function NotFoundPage() {
  return (
    <div className="space-y-5">
      <p className="font-bold text-brand">404</p>
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Página não encontrada
      </h1>
      <p className="text-muted">
        Este endereço não está disponível. Volte ao início para continuar.
      </p>
      <a className="inline-block font-bold text-brand underline" href="#/">
        Voltar ao início
      </a>
    </div>
  );
}
