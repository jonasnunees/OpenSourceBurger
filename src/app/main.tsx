/**
 * Ponto de partida da aplicação: prepara o endereço da página e coloca as telas React no elemento root do HTML.
 * React é a biblioteca que atualiza a interface quando os dados mudam.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { normalizeRoute } from './routes';
import { captureRecoveryLink } from '../services/recovery-link';
import './styles.css';

// Retira a credencial de recuperação do endereço antes de montar a interface.
captureRecoveryLink(window.location, window.history);
function normalizeLocation() {
  const route = normalizeRoute(window.location.hash || '#/');
  if (window.location.hash !== '#' + route) window.history.replaceState(null, '', '#' + route);
}
normalizeLocation();
window.addEventListener('hashchange', normalizeLocation);

// Liga o React ao espaço reservado no HTML. StrictMode ajuda a detectar problemas no desenvolvimento.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
