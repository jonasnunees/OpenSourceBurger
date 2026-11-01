/**
 * Busca os dados da loja e os compartilha com os componentes.
 * Distingue carregamento, falha e sucesso para a interface mostrar a situação correta.
 */
import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { StoreData } from '../types/store-data';
import { getStore } from '../services/store-service';

type StoreState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: StoreData };
const StoreContext = createContext<(StoreState & { retry: () => void }) | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoreState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    // Permite cancelar a consulta quando o componente sai da tela ou uma nova tentativa começa.
    const controller = new AbortController();
    getStore(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: 'ready', data });
      },
      () => {
        if (!controller.signal.aborted) setState({ status: 'error' });
      },
    );
    return () => controller.abort();
  }, [attempt]);
  // Volta ao estado de carregamento e muda o contador para iniciar outra consulta.
  function retry() {
    setState({ status: 'loading' });
    setAttempt((value) => value + 1);
  }
  return <StoreContext value={{ ...state, retry }}>{children}</StoreContext>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore requires StoreProvider');
  return store;
}
