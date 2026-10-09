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
import { AuthProvider, useAuth } from './AuthProvider';
import { AddressEditorPage, AddressListPage } from '../pages/account/AddressPages';
import {
  AccountPage,
  LoginPage,
  RecoverPasswordPage,
  RegisterPage,
  ResetPasswordPage,
} from '../pages/account/AuthPages';

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function getSnapshot() {
  return getRoutePath(window.location.hash);
}

function AppShell() {
  const auth = useAuth();
  const path = useSyncExternalStore(subscribe, getSnapshot);
  const route = ROUTES.find((item) => item.path === path);

  useEffect(() => {
    const protectedPaths = ['/minha-conta', '/enderecos', '/editar-endereco'];
    if (protectedPaths.includes(path) && !auth.session) {
      const redirect = encodeURIComponent(path);
      window.location.hash = `/login?redirect=${redirect}`;
      return;
    }
    document.title = `${route?.label ?? 'Página não encontrada'} — Open Source Burger`;
    document.querySelector<HTMLElement>('h1')?.focus();
    window.scrollTo(0, 0);
  }, [auth.session, path, route]);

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
          <ModalityPage token={auth.session?.token} />
        ) : path === '/finalizar-pedido' || path === '/finalizar-pedido-entrega' ? (
          <CheckoutPage token={auth.session?.token} />
        ) : path === '/pedido-confirmado' ? (
          <ConfirmationPage token={auth.session?.token} />
        ) : path === '/login' ? (
          <LoginPage />
        ) : path === '/cadastro' ? (
          <RegisterPage />
        ) : path === '/recuperar-senha' ? (
          <RecoverPasswordPage />
        ) : path === '/redefinir-senha' ? (
          <ResetPasswordPage />
        ) : path === '/minha-conta' ? (
          <AccountPage />
        ) : path === '/enderecos' ? (
          <AddressListPage token={auth.session?.token} />
        ) : path === '/editar-endereco' ? (
          <AddressEditorPage token={auth.session?.token} />
        ) : path === '/componentes' ? (
          <ComponentLibraryPage />
        ) : (
          <NotFoundPage />
        )}
      </AppLayout>
    </StoreProvider>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
