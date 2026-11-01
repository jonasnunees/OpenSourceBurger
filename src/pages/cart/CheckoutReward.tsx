/**
 * Oferece a seleção de um prêmio de fidelidade para resgate durante a compra.
 */
import { useEffect, useState } from 'react';
import { getLoyaltyBalance } from '../../services/loyalty-service';
import type { ApiToken } from '../../services/api-client';
import type { RedeemedReward } from '../../types/loyalty';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Feedback } from '../../components/ui/Feedback';

export function CheckoutReward({
  token,
  rewards,
  selected,
  onSelect,
}: {
  token: ApiToken;
  rewards: readonly RedeemedReward[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  const [balance, setBalance] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getLoyaltyBalance(token, controller.signal).then(
      (value) => {
        if (!controller.signal.aborted) setBalance(value);
      },
      () => {
        if (!controller.signal.aborted) setError('Não foi possível consultar seus pontos.');
      },
    );
    return () => controller.abort();
  }, [token, attempt]);
  const reward = rewards.find((item) => item.id === selected);
  return (
    <section className="space-y-3" aria-label="Resgate de prêmio">
      <h2 className="text-xl font-bold">Resgatar um prêmio</h2>
      <p>
        Escolha um prêmio para receber junto com este pedido. Os pontos serão descontados ao
        finalizar e devolvidos se o pedido for cancelado.
      </p>
      {error ? (
        <Feedback
          tone="error"
          title={error}
          action={
            <Button
              onClick={() => {
                setError('');
                setBalance(null);
                setAttempt((value) => value + 1);
              }}
            >
              Consultar pontos novamente
            </Button>
          }
        />
      ) : balance === null ? (
        <p role="status">Consultando pontos…</p>
      ) : (
        <p>Saldo: {balance.toLocaleString('pt-BR')} pontos</p>
      )}
      <Select
        label="Prêmio do pedido"
        value={selected}
        onChange={(event) => onSelect(event.target.value)}
      >
        <option value="">Não resgatar neste pedido</option>
        {rewards.map((item) => (
          <option
            key={item.id}
            value={item.id}
            disabled={balance === null || item.requiredPoints > balance}
          >
            {item.name} — {item.requiredPoints.toLocaleString('pt-BR')} pontos
          </option>
        ))}
      </Select>
      {reward && (
        <p role="status">
          Você confirma o uso de {reward.requiredPoints.toLocaleString('pt-BR')} pontos ao finalizar
          o pedido. Prêmio: {reward.name}.
        </p>
      )}
      {balance !== null && !rewards.some((item) => item.requiredPoints <= balance) && (
        <p>Você ainda não tem pontos suficientes para os prêmios disponíveis.</p>
      )}
    </section>
  );
}
