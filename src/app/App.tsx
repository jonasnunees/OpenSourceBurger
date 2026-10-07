import { useEffect, useSyncExternalStore } from 'react';
import { ComponentLibraryPage } from '../pages/component-library/ComponentLibraryPage';
import { HomePage } from '../pages/home/HomePage';
import { CatalogPage } from '../pages/catalog/CatalogPage';
import { NotFoundPage } from '../pages/not-found/NotFoundPage';
import { getRoutePath, ROUTES } from './routes';
import { AppLayout } from '../components/layout/AppLayout';
import { StoreProvider } from './StoreProvider';
import { CartPage } from '../pages/cart/CartPage';
import { GuestPage } from '../pages/cart/GuestPage';
import { CheckoutPage } from '../pages/cart/CheckoutPage';
import { ModalityPage } from '../pages/cart/ModalityPage';
import { ConfirmationPage } from '../pages/cart/ConfirmationPage';

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function getSnapshot() {
  return getRoutePath(window.location.hash);
}

export function App() {
  const path = useSyncExternalStore(subscribe, getSnapshot);
  const route = ROUTES.find((item) => item.path === path);

  useEffect(() => {
    document.title = `${route?.label ?? 'Página não encontrada'} — Open Source Burger`;
    document.querySelector<HTMLElement>('h1')?.focus();
    window.scrollTo(0, 0);
  }, [path, route]);

  return (
    <StoreProvider>
      <AppLayout path={path}>
        {path === '/' ? (
          <HomePage />
        ) : path === '/cardapio' ? (
          <CatalogPage />
        ) : path === '/carrinho' ? (
          <CartPage />
        ) : path === '/pedido-visitante' ? (
          <GuestPage />
        ) : path === '/modalidade' ? (
          <ModalityPage />
        ) : path === '/finalizar-pedido' || path === '/finalizar-pedido-entrega' ? (
          <CheckoutPage />
        ) : path === '/pedido-confirmado' ? (
          <ConfirmationPage />
        ) : path === '/componentes' ? (
          <ComponentLibraryPage />
        ) : (
          <NotFoundPage />
        )}
      </AppLayout>
    </StoreProvider>
  );
}
