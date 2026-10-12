import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ROUTES } from '../../app/routes';
import { readCart } from '../../services/cart-service';
import { useStore } from '../../app/StoreProvider';
import logo from '../../assets/images/logo.webp';

const menu = [
  { path: '/cardapio', label: 'Cardápio' },
  { path: '/carrinho', label: 'Meu Carrinho' },
  { path: '/meus-pedidos', label: 'Meus Pedidos' },
  { path: '/minha-conta', label: 'Minha Conta' },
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
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const phone =
    store.status === 'ready' ? store.data.settings.phone?.replace(/\D/g, '') : undefined;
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
      <header className="fixed inset-x-0 top-0 z-40 flex h-18 items-center gap-6 bg-[#242424] px-6 shadow-md">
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
        <a
          href="#/"
          className="min-w-0 flex-1 truncate font-display text-2xl font-bold tracking-wide uppercase"
        >
          {path === '/'
            ? 'Open Source Burger'
            : (ROUTES.find((route) => route.path === path)?.label ?? 'Open Source Burger')}
        </a>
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
          {count > 0 && (
            <span className="absolute top-0 right-0 rounded-full bg-red-600 px-1.5 text-xs font-bold">
              {count}
            </span>
          )}
        </a>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className={path === '/' ? '' : 'mx-auto min-w-0 max-w-5xl px-5 py-8 sm:px-8'}
      >
        {children}
      </main>
      <dialog
        ref={dialogRef}
        id={menuId}
        aria-label="Menu de navegação"
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-[min(80vw,320px)] max-w-none overflow-y-auto border-0 bg-surface p-0 text-white"
        onCancel={(event) => {
          event.preventDefault();
          closeMenu();
        }}
        onClose={() => {
          setMenuOpen(false);
          triggerRef.current?.focus();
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
        <div className="relative border-b border-white/10 px-6 py-8">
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
            className="absolute top-2 right-2 min-h-11 min-w-11 text-2xl"
          >
            ×
          </button>
        </div>
        <nav aria-label="Navegação principal" className="py-3">
          {menu.map((item) => (
            <a
              key={item.path}
              href={`#${item.path}`}
              onClick={closeMenu}
              aria-current={path === item.path ? 'page' : undefined}
              className="block border-b border-white/5 px-6 py-4 text-[#f1f1f1] hover:bg-white/5 hover:text-brand aria-[current=page]:text-brand"
            >
              {item.label}
            </a>
          ))}
          <a
            href="#/localizacao"
            onClick={closeMenu}
            className="block border-b border-white/5 px-6 py-4 hover:text-brand"
          >
            Localização
          </a>
          <a
            href="#/area-de-entrega"
            onClick={closeMenu}
            className="block border-b border-white/5 px-6 py-4 hover:text-brand"
          >
            Área de Entrega
          </a>
          {phone && (
            <a
              href={`https://wa.me/${phone.startsWith('55') ? phone : `55${phone}`}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block px-6 py-4 hover:text-brand"
            >
              Pedir pelo WhatsApp
            </a>
          )}
        </nav>
        <footer className="border-t border-white/10 px-6 py-5 text-center text-xs text-muted">
          Desenvolvido por{' '}
          <a
            href="https://github.com/jonasnunees"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            Jonas Nunes
          </a>
        </footer>
      </dialog>
    </div>
  );
}
