import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { normalizeRoute } from './routes';
import { captureRecoveryLink } from '../services/recovery-link';
import './styles.css';

captureRecoveryLink(window.location, window.history);
function normalizeLocation() {
  const route = normalizeRoute(window.location.hash || '#/');
  if (window.location.hash !== '#' + route) window.history.replaceState(null, '', '#' + route);
}
normalizeLocation();
window.addEventListener('hashchange', normalizeLocation);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
