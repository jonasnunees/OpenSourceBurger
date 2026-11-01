/**
 * Controla o formulário de nota e comentário para avaliar um pedido.
 */
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Feedback } from '../../components/ui/Feedback';
import { submitReview } from '../../services/review-service';
import type { ApiToken } from '../../services/api-client';

export function OrderReview({
  orderId,
  token,
  initialRating,
}: {
  orderId: string;
  token: ApiToken;
  initialRating?: number | null;
}) {
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const [saved, setSaved] = useState(initialRating ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const confirmation = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (saved && !initialRating) confirmation.current?.focus();
  }, [saved, initialRating]);
  if (saved)
    return (
      <p ref={confirmation} tabIndex={-1} role="status">
        Sua avaliação: {saved} de 5 estrelas. Obrigado!
      </p>
    );
  return (
    <details className="border-t border-line pt-3">
      <summary className="min-h-12 cursor-pointer py-3 font-bold text-brand">
        Avaliar pedido
      </summary>
      <form
        className="space-y-4 py-3"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          setError('');
          try {
            await submitReview(token, orderId, Number(rating), comment);
            setSaved(Number(rating));
          } catch (reason) {
            setError(
              reason instanceof Error ? reason.message : 'Não foi possível enviar sua avaliação.',
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <Select
          label="Nota do pedido"
          value={rating}
          disabled={busy}
          onChange={(event) => setRating(event.target.value)}
        >
          {[5, 4, 3, 2, 1].map((value) => (
            <option key={value} value={value}>
              {value} de 5 estrelas
            </option>
          ))}
        </Select>
        <label className="block space-y-2">
          <span>Comentário (opcional)</span>
          <textarea
            className="ui-field min-h-24 py-3"
            value={comment}
            maxLength={1000}
            disabled={busy}
            onChange={(event) => setComment(event.target.value)}
          />
        </label>
        {error && <Feedback tone="error" title={error} />}
        <Button type="submit" loading={busy}>
          Enviar avaliação
        </Button>
      </form>
    </details>
  );
}
