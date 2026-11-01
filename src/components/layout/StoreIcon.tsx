/**
 * Desenha os ícones usados na navegação a partir de traçados SVG.
 * SVG descreve formas geométricas que continuam nítidas em diferentes tamanhos.
 */
const paths = {
  navigation: 'm3 11 19-9-9 19-2-8-8-2Z',
  gift: 'M3 8h18v4H3ZM5 12v9h14v-9M12 8v13M12 8H7a3 3 0 1 1 3-3Zm0 0h5a3 3 0 1 0-3-3Z',
  ticket: 'M4 4h16v5a3 3 0 0 0 0 6v5H4v-5a3 3 0 0 0 0-6V4ZM15 4v2m0 3v2m0 3v2m0 2v2',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z',
  book: 'M12 7v14m0-14C9 4 5 4 2 5v15c4-1 7-1 10 1 3-2 6-2 10-1V5c-3-1-7-1-10 2',
  cart: 'M3 3h2l3 12h11l2-9H6M9 20h.01M18 20h.01',
  clock: 'M12 8v4H8M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  user: 'M20 21v-2a7 7 0 0 0-14 0v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  area: 'M12 2h.01M17 3.34h.01M20.66 7h.01M22 12h.01M20.66 17h.01M17 20.66h.01M12 22h.01M7 20.66h.01M3.34 17h.01M2 12h.01M3.34 7h.01M7 3.34h.01',
  message: 'M21 11.5a9 9 0 0 1-13.4 8L3 21l1.5-4.6A9 9 0 1 1 21 11.5ZM8 12h.01M12 12h.01M16 12h.01',
  phone:
    'M22 16.9v3a2 2 0 0 1-2.2 2A20 20 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 3a2 2 0 0 1-.6 1.7L7.7 9.7a16 16 0 0 0 6.6 6.6l1.3-1.3a2 2 0 0 1 1.7-.6l3 .5a2 2 0 0 1 1.7 2Z',
  bike: 'M18 17 13 7H8M15 3h3v4M5 17l5-10 5 10H5ZM9 17a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM23 17a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  store:
    'M3 10v11h18V10M3 3h18l2 7a4 4 0 0 1-6 2 4 4 0 0 1-5 0 4 4 0 0 1-5 0 4 4 0 0 1-6-2l2-7ZM9 21v-7h6v7',
  chevron: 'm9 18 6-6-6-6',
} as const;

export function StoreIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'area' ? (
        <circle cx="12" cy="12" r="10" strokeDasharray="3 3" />
      ) : (
        <path d={paths[name]} />
      )}
    </svg>
  );
}
