import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ROUTES } from '../../app/routes';
import logo from '../../assets/images/logo.webp';
import { StoreInformation } from './StoreInformation';

type NavigationProps = { path: string; onNavigate?: () => void };

function Navigation({ path, onNavigate }: NavigationProps) {
  return (
    <nav aria-label="Navegação principal" className="space-y-2">
      {ROUTES.filter((route) => route.path !== '/editar-endereco').map((route) => (
        <a
          key={route.path}
          href={`#${route.path}`}
          onClick={onNavigate}
          aria-current={path === route.path ? 'page' : undefined}
          className="block rounded-lg px-4 py-3 font-bold text-muted hover:bg-white/5 hover:text-white aria-[current=page]:bg-brand/15 aria-[current=page]:text-brand"
        >
          {route.label}
        </a>
      ))}
    </nav>
  );
}

export function AppLayout({ path, children }: { path: string; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const titleId = useId();

  function closeMenu() {
    dialogRef.current?.close();
    setMenuOpen(false);
  }

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const close = () => {
      dialogRef.current?.close();
      setMenuOpen(false);
    };
    desktop.addEventListener('change', close);
    window.addEventListener('hashchange', close);
    return () => {
      desktop.removeEventListener('change', close);
      window.removeEventListener('hashchange', close);
    };
  }, []);

  return (
    <div className="min-h-dvh">
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
        className="fixed top-3 left-3 z-50 -translate-y-24 rounded-lg bg-brand px-4 py-3 font-bold text-page focus:translate-y-0"
      >
        Pular para o conteúdo
      </a>
      <header className="border-b border-white/10 bg-surface">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4">
          <a href="#/" aria-label="Open Source Burger — início" className="min-w-0">
            <img
              src={logo}
              alt="Open Source Burger"
              width="160"
              height="56"
              className="h-auto max-w-full"
            />
          </a>
          <button
            ref={triggerRef}
            type="button"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-haspopup="dialog"
            className="shrink-0 rounded-lg border border-white/20 px-4 py-3 font-bold md:hidden"
            onClick={() => {
              dialogRef.current?.showModal();
              setMenuOpen(true);
            }}
          >
            Abrir menu
          </button>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl md:grid-cols-[15rem_minmax(0,1fr)]">
        <aside aria-label="Menu lateral" className="hidden border-r border-white/10 p-5 md:block">
          <Navigation path={path} />
        </aside>
        <main id="main-content" tabIndex={-1} className="min-w-0 px-5 py-10 sm:px-8 sm:py-12">
          {children}
        </main>
      </div>
      <StoreInformation />
      <dialog
        ref={dialogRef}
        id={menuId}
        aria-labelledby={titleId}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-[min(20rem,90vw)] max-w-none overflow-y-auto border-r border-white/10 bg-surface p-5 text-white"
        onCancel={(event) => {
          event.preventDefault();
          closeMenu();
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Tab') return;
          const controls = event.currentTarget.querySelectorAll<HTMLElement>('button, a[href]');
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
        onClose={() => {
          setMenuOpen(false);
          if (triggerRef.current?.getClientRects().length) triggerRef.current.focus();
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom
          )
            closeMenu();
        }}
      >
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 id={titleId} className="font-display text-3xl font-bold">
            Menu
          </h2>
          <button
            type="button"
            autoFocus
            onClick={closeMenu}
            className="rounded-lg border border-white/20 px-3 py-3 font-bold"
          >
            Fechar menu
          </button>
        </div>
        <Navigation path={path} onNavigate={closeMenu} />
      </dialog>
    </div>
  );
}
