/**
 * Estrutura compartilhada pelas telas: cabeçalho, menu, conteúdo e rodapé.
 * O menu usa um diálogo para controlar foco, fechamento e rolagem durante a navegação.
 */
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ROUTES } from '../../app/routes';
import { readCart } from '../../services/cart-service';
import { useStore } from '../../app/StoreProvider';
import { StoreIcon } from './StoreIcon';
import logo from '../../assets/images/logo.webp';

const menu = [
  { path: '/cardapio', label: 'Cardápio', icon: 'book' },
  { path: '/promocoes', label: 'Promoções', icon: 'star' },
  { path: '/carrinho', label: 'Meu Carrinho', icon: 'cart' },
  { path: '/meus-pedidos', label: 'Meus Pedidos', icon: 'clock' },
  { path: '/meus-cupons', label: 'Meus Cupons', icon: 'ticket' },
  { path: '/minha-conta', label: 'Minha Conta', icon: 'user' },
  { path: '/programa-fidelidade', label: 'Programa de Fidelidade', icon: 'gift' },
  { path: '/administracao', label: 'Administração', icon: 'user' },
];

export function AppLayout({ path, children }: { path: string; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cart, setCart] = useState(readCart);
  const store = useStore();
  const menuId = useId();
  function closeMenu() {
    dialogRef.current?.close();
  }
  useEffect(() => {
    // Fecha o menu ao trocar de página e acompanha mudanças do carrinho para atualizar o resumo.
    const close = () => dialogRef.current?.close();
    const refresh = () => setCart(readCart());
    window.addEventListener('hashchange', close);
    window.addEventListener('osb-cart-change', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('hashchange', close);
      window.removeEventListener('osb-cart-change', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    // Impede que o conteúdo atrás do menu role e restaura a configuração anterior quando ele fecha.
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);
  // Define a etapa anterior de cada tela do processo de compra.
  const backPaths: Record<string, string> = {
    '/pedido-visitante': '/carrinho',
    '/modalidade': '/pedido-visitante',
    '/endereco-de-entrega': '/modalidade',
    '/finalizar-pedido': '/modalidade',
    '/finalizar-pedido-entrega': '/endereco-de-entrega',
  };
  const back = backPaths[path];
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const configuredPhone =
    store.status === 'ready' ? store.data.settings.phone?.replace(/\D/g, '') : undefined;
  const phone = configuredPhone || '5522981104103';
  const whatsappUrl = `https://wa.me/${phone.startsWith('55') ? phone : `55${phone}`}?text=${encodeURIComponent('Olá! Gostaria de fazer um pedido.')}`;
  return (
    <div className="min-h-dvh pt-18">
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
        className="fixed top-3 left-3 z-50 -translate-y-24 rounded-lg bg-brand px-4 py-3 font-bold focus:translate-y-0"
      >
        Pular para o conteúdo
      </a>
      <header className="fixed inset-x-0 top-0 z-40 flex h-18 items-center gap-3 bg-[#242424] px-4 shadow-md">
        {back ? (
          <a
            href={`#${back}`}
            aria-label="Voltar à etapa anterior"
            className="flex min-h-11 min-w-11 items-center justify-center text-2xl"
          >
            ←
          </a>
        ) : (
          <button
            ref={triggerRef}
            type="button"
            aria-label="Abrir menu"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-haspopup="dialog"
            className="flex min-h-11 min-w-11 items-center justify-center"
            onClick={() => {
              dialogRef.current?.showModal();
              setMenuOpen(true);
            }}
          >
            <svg
              aria-hidden="true"
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <path d="M3 6h18M3 12h18M3 18h18" />
            </svg>
          </button>
        )}
        {path === '/localizacao' || path === '/programa-fidelidade' ? (
          <h1
            tabIndex={-1}
            className="min-w-0 flex-1 truncate font-display text-[1.4rem] font-bold tracking-[1.5px] uppercase"
          >
            {path === '/localizacao' ? 'Localização' : 'Programa de Fidelidade'}
          </h1>
        ) : (
          <a
            href="#/"
            className="min-w-0 flex-1 truncate font-display text-[1.4rem] font-bold tracking-[1.5px] uppercase"
          >
            {path === '/'
              ? 'Open Source Burger'
              : ['/pedido-visitante', '/modalidade', '/endereco-de-entrega'].includes(path)
                ? 'Pedido'
                : path === '/pedido-confirmado'
                  ? 'Pedido confirmado'
                  : path.startsWith('/finalizar-pedido')
                    ? 'Finalizar pedido'
                    : (ROUTES.find((route) => route.path === path)?.label ?? 'Open Source Burger')}
          </a>
        )}
        {path === '/pedido-confirmado' ? (
          <a
            href="#/"
            aria-label="Ir para a página inicial"
            className="flex min-h-11 min-w-11 items-center justify-center"
          >
            <svg
              aria-hidden="true"
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="m3 10 9-7 9 7v11h-7v-7h-4v7H3Z" />
            </svg>
          </a>
        ) : (
          path !== '/' && (
            <a
              href="#/carrinho"
              aria-label={`Meu carrinho, ${count} itens`}
              className="relative flex min-h-11 min-w-11 items-center justify-center"
            >
              <svg
                aria-hidden="true"
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M3 3h2l3 12h11l2-9H6M9 20h.01M18 20h.01" />
              </svg>
              {(count > 0 ||
                path === '/cardapio' ||
                path === '/promocoes' ||
                path === '/programa-fidelidade') && (
                <span className="absolute top-0 right-0 rounded-full bg-red-600 px-1.5 text-xs font-bold">
                  {count}
                </span>
              )}
            </a>
          )
        )}
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className={
          path === '/' ||
          path === '/cardapio' ||
          path === '/promocoes' ||
          path === '/localizacao' ||
          path === '/programa-fidelidade'
            ? 'min-w-0'
            : 'mx-auto min-w-0 max-w-5xl px-5 py-8 sm:px-8'
        }
      >
        {children}
      </main>
      <dialog
        ref={dialogRef}
        id={menuId}
        aria-label="Menu de navegação"
        className="store-drawer"
        onCancel={(event) => {
          event.preventDefault();
          closeMenu();
        }}
        onClose={() => {
          setMenuOpen(false);
          triggerRef.current?.focus();
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Tab') return;
          const controls = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>('a[href], button'),
          ).filter((element) => !element.matches(':disabled') && element.getClientRects().length);
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX > bounds.right ||
            event.clientX < bounds.left ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom
          )
            closeMenu();
        }}
      >
        <div className="relative border-b border-white/10 px-6 pt-8 pb-6">
          <a href="#/" onClick={closeMenu}>
            <img
              src={logo}
              alt="Open Source Burger — início"
              width="160"
              height="56"
              className="mx-auto h-auto w-40"
            />
          </a>
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={closeMenu}
            className="absolute top-2 right-2 flex min-h-11 min-w-11 items-center justify-center rounded-lg text-2xl"
          >
            ×
          </button>
        </div>
        <nav aria-label="Navegação principal" className="flex-1 py-3">
          {menu.map((item) => (
            <a
              key={item.path}
              href={`#${item.path}`}
              onClick={closeMenu}
              aria-current={path === item.path ? 'page' : undefined}
              className="store-menu-item"
            >
              <StoreIcon
                name={item.icon as 'book' | 'cart' | 'clock' | 'user' | 'star' | 'ticket' | 'gift'}
              />
              {item.label}
            </a>
          ))}
          <a
            href="#/localizacao"
            aria-current={path === '/localizacao' ? 'page' : undefined}
            onClick={closeMenu}
            className="store-menu-item"
          >
            <StoreIcon name="pin" />
            Localização
          </a>
          <a
            href="#/area-de-entrega"
            aria-current={path === '/area-de-entrega' ? 'page' : undefined}
            onClick={closeMenu}
            className="store-menu-item"
          >
            <StoreIcon name="area" />
            Área de Entrega
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Pedir pelo WhatsApp (abre em nova aba)"
            onClick={closeMenu}
            className="store-menu-item"
          >
            <StoreIcon name="message" />
            Pedir pelo WhatsApp
          </a>
        </nav>
        <footer className="store-menu-footer">
          <nav aria-label="Documentos legais" className="mb-4 flex flex-wrap gap-3">
            <a
              href="#/termos-de-uso"
              onClick={closeMenu}
              className="inline-flex min-h-11 items-center underline"
            >
              Termos de Uso
            </a>
            <a
              href="#/politica-de-privacidade"
              onClick={closeMenu}
              className="inline-flex min-h-11 items-center underline"
            >
              Política de Privacidade
            </a>
          </nav>
          Desenvolvido por{' '}
          <a
            href="https://github.com/jonasnunees"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            Jonas Nunes
          </a>
          <p>
            Ícones por{' '}
            <a href="https://lucide.dev" target="_blank" rel="noopener noreferrer">
              Lucide
            </a>
          </p>
        </footer>
      </dialog>
    </div>
  );
}
