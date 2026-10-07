export function HomePage() {
  return (
    <div className="space-y-5">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Open Source Burger
      </h1>
      <a className="inline-block font-bold text-brand underline" href="#/cardapio">
        Ver cardápio
      </a>
      <a className="inline-block font-bold text-brand underline" href="#/componentes">
        Conhecer os componentes
      </a>
    </div>
  );
}
