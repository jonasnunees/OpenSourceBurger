import { useEffect, useSyncExternalStore } from 'react';
import { ComponentLibraryPage } from '../pages/component-library/ComponentLibraryPage';
import { HomePage } from '../pages/home/HomePage';
import { NotFoundPage } from '../pages/not-found/NotFoundPage';
import { getRoutePath, ROUTES } from './routes';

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
    <>
      <nav
        aria-label="Navegação principal"
        className="flex gap-5 border-b border-white/10 px-5 py-4"
      >
        {ROUTES.map((item) => (
          <a
            key={item.path}
            href={`#${item.path}`}
            aria-current={path === item.path ? 'page' : undefined}
            className="font-bold text-brand underline"
          >
            {item.label}
          </a>
        ))}
      </nav>
      {path === '/' ? (
        <HomePage />
      ) : path === '/componentes' ? (
        <ComponentLibraryPage />
      ) : (
        <NotFoundPage />
      )}
    </>
  );
}
