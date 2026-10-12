import { useEffect, useState } from 'react';
import { useAuth } from '../../app/AuthProvider';
import { getApiData } from '../../services/api-client';
import { Feedback, LoadingState } from '../../components/ui/Feedback';
import { Button } from '../../components/ui/Button';

export function LoyaltyPage() {
  const auth = useAuth();
  const [balance, setBalance] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getApiData<{ balance: number }>('/api/loyalty', auth.getToken, controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return;
        if (!Number.isSafeInteger(result.balance)) {
          setError('Saldo inválido recebido do serviço.');
          return;
        }
        setBalance(result.balance);
      },
      (reason: unknown) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error ? reason.message : 'Não foi possível consultar seus pontos.',
          );
      },
    );
    return () => controller.abort();
  }, [auth.getToken, attempt]);
  return (
    <div className="space-y-6">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Meus pontos
      </h1>
      {error ? (
        <Feedback
          tone="error"
          title={error}
          action={
            <Button
              onClick={() => {
                setError('');
                setAttempt((value) => value + 1);
              }}
            >
              Tentar novamente
            </Button>
          }
        />
      ) : balance === null ? (
        <LoadingState label="Consultando seus pontos…" />
      ) : (
        <p className="rounded-xl border border-line bg-surface p-5 text-xl">
          Saldo: <strong>{balance} pontos</strong>
        </p>
      )}
      <p>O resgate de prêmios ainda não está disponível nesta versão.</p>
      <a href="#/minha-conta" className="auth-link">
        Voltar para minha conta
      </a>
    </div>
  );
}
