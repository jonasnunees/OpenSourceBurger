/**
 * Coordena a navegação: o trecho do endereço após # determina qual tela aparece.
 * Também disponibiliza a sessão de acesso e os dados da loja para as telas.
 */
import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react';
import { CouponsPage } from '../pages/coupons/CouponsPage';
import { ProfilePage } from '../pages/account/ProfilePage';
import { LoyaltyPage } from '../pages/account/LoyaltyPage';
import { HomePage } from '../pages/home/HomePage';
import { StorePage } from '../pages/home/StorePage';
import { LocationPage } from '../pages/location/LocationPage';
import { TermsPage } from '../pages/legal/TermsPage';
import { PrivacyPage } from '../pages/legal/PrivacyPage';
import { PromotionsPage } from '../pages/promotions/PromotionsPage';
import { CatalogPage } from '../pages/catalog/CatalogPage';
import { PersonalizationPage } from '../pages/catalog/PersonalizationPage';
import { NotFoundPage } from '../pages/not-found/NotFoundPage';
import { getRoutePath, ROUTES } from './routes';
import { getPageMetadata } from './page-metadata';
import { AppLayout } from '../components/layout/AppLayout';
import { StoreProvider } from './StoreProvider';
import { CartPage } from '../pages/cart/CartPage';
import { GuestPage } from '../pages/cart/GuestPage';
import { CheckoutPage } from '../pages/cart/CheckoutPage';
import { DeliveryAddressPage } from '../pages/cart/DeliveryAddressPage';
import { ModalityPage } from '../pages/cart/ModalityPage';
import { ConfirmationPage } from '../pages/cart/ConfirmationPage';
import { AuthProvider, useAuth } from './AuthProvider';
import { AddressEditorPage, AddressListPage } from '../pages/account/AddressPages';
import { OrdersPage } from '../pages/account/OrdersPage';
import { Feedback } from '../components/ui/Feedback';
import {
  AccountPage,
  LoginPage,
  RecoverPasswordPage,
  RegisterPage,
  ResetPasswordPage,
} from '../pages/account/AuthPages';

// Carrega a biblioteca de exemplos somente quando ela for acessada, reduzindo o trabalho inicial.
const ComponentLibraryPage = lazy(() =>
  import('../pages/component-library/ComponentLibraryPage').then((module) => ({
    default: module.ComponentLibraryPage,
  })),
);
const AdminPage = lazy(() =>
  import('../pages/admin/AdminPage').then((module) => ({ default: module.AdminPage })),
);

// Acompanha mudanças no endereço e devolve a função que remove esse acompanhamento.
function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

// Lê o caminho atual após #; sem caminho informado, considera a página inicial.
function getSnapshot() {
  return window.location.hash || '#/';
}

function AppShell() {
  const auth = useAuth();
  const hash = useSyncExternalStore(subscribe, getSnapshot);
  const path = getRoutePath(hash);
  const route = ROUTES.find((item) => item.path === path);

  // Após mudar de tela ou de sessão, verifica o acesso, atualiza o título e posiciona o foco no conteúdo.
  useEffect(() => {
    const protectedPaths = [
      '/minha-conta',
      '/meus-dados',
      '/enderecos',
      '/meus-pedidos',
      '/meus-cupons',
      '/editar-endereco',
    ];
    if (auth.ready && protectedPaths.includes(path) && !auth.session) {
      const redirect = encodeURIComponent(window.location.hash.slice(1) || path);
      window.location.replace(`#/login?redirect=${redirect}`);
      return;
    }
    document.title = `${route?.label ?? 'Página não encontrada'} — Open Source Burger`;
    const metadata = getPageMetadata(path);
    for (const [name, content] of Object.entries(metadata)) {
      document
        .querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
        ?.setAttribute('content', content);
    }
    const heading = document.querySelector<HTMLElement>('h1');
    (heading ?? document.getElementById('main-content'))?.focus();
    window.scrollTo(0, 0);
  }, [auth.ready, auth.session, path, route]);

  // Estas telas aguardam a verificação da sessão para não usar uma identidade ainda indefinida.
  const authDependentPaths = [
    '/minha-conta',
    '/meus-dados',
    '/enderecos',
    '/meus-pedidos',
    '/meus-cupons',
    '/editar-endereco',
    '/modalidade',
    '/endereco-de-entrega',
    '/finalizar-pedido',
    '/finalizar-pedido-entrega',
    '/pedido-confirmado',
  ];
  const token = auth.session ? auth.getToken : undefined;
  return (
    <StoreProvider>
      <AppLayout
        key={path === '/cadastro' ? 'registration' : (auth.session?.userId ?? 'guest')}
        path={path}
      >
        {(!auth.ready ||
          (!auth.session &&
            [
              '/minha-conta',
              '/meus-dados',
              '/enderecos',
              '/editar-endereco',
              '/meus-pedidos',
              '/meus-cupons',
            ].includes(path))) &&
        authDependentPaths.includes(path) ? (
          <Feedback tone="warning" title="Verificando sua sessão…" />
        ) : path === '/administracao' ? (
          <Suspense fallback={<Feedback tone="warning" title="Carregando administração…" />}>
            <AdminPage key={auth.session?.userId ?? 'guest'} />
          </Suspense>
        ) : path === '/' ? (
          <HomePage />
        ) : path === '/localizacao' ? (
          <LocationPage />
        ) : path === '/area-de-entrega' ? (
          <StorePage />
        ) : path === '/termos-de-uso' ? (
          <TermsPage />
        ) : path === '/politica-de-privacidade' ? (
          <PrivacyPage />
        ) : path === '/cardapio' ? (
          <CatalogPage />
        ) : path === '/personalizar' ? (
          <PersonalizationPage key={hash} />
        ) : path === '/promocoes' ? (
          <PromotionsPage />
        ) : path === '/carrinho' ? (
          <CartPage />
        ) : path === '/pedido-visitante' ? (
          <GuestPage />
        ) : path === '/modalidade' ? (
          <ModalityPage />
        ) : path === '/endereco-de-entrega' ? (
          <DeliveryAddressPage token={token} />
        ) : path === '/finalizar-pedido' || path === '/finalizar-pedido-entrega' ? (
          <CheckoutPage token={token} />
        ) : path === '/pedido-confirmado' ? (
          <ConfirmationPage token={token} />
        ) : path === '/login' ? (
          <LoginPage key={hash} />
        ) : path === '/cadastro' ? (
          <RegisterPage />
        ) : path === '/recuperar-senha' ? (
          <RecoverPasswordPage />
        ) : path === '/redefinir-senha' ? (
          <ResetPasswordPage />
        ) : path === '/minha-conta' ? (
          <AccountPage />
        ) : path === '/meus-dados' ? (
          <ProfilePage />
        ) : path === '/programa-fidelidade' ? (
          <LoyaltyPage />
        ) : path === '/enderecos' ? (
          <AddressListPage token={token} />
        ) : path === '/editar-endereco' ? (
          <AddressEditorPage token={token} />
        ) : path === '/meus-pedidos' ? (
          <OrdersPage />
        ) : path === '/meus-cupons' ? (
          <CouponsPage />
        ) : path === '/componentes' ? (
          <Suspense fallback={<Feedback tone="warning" title="Carregando componentes…" />}>
            <ComponentLibraryPage />
          </Suspense>
        ) : (
          <NotFoundPage />
        )}
      </AppLayout>
    </StoreProvider>
  );
}

// Envolve toda a aplicação com o provedor que compartilha as informações de acesso à conta.
export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
