import { CartSummary } from '../../components/catalog/CartSummary';

/** Entry point for the next checkout migration; never mixes React and legacy carts. */
export function ModalityPage() {
  return (
    <div className="space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Modalidade do pedido
      </h1>
      <p className="text-muted">
        A escolha da modalidade será disponibilizada na próxima etapa da migração. Seu carrinho
        permanece salvo.
      </p>
      <CartSummary />
      <a href="#/carrinho" className="inline-block py-3 text-brand underline">
        Voltar à revisão do pedido
      </a>
    </div>
  );
}
