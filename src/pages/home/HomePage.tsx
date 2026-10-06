export function HomePage() {
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-5 py-12">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Open Source Burger
      </h1>
      <p className="text-muted">A nova experiência está sendo preparada.</p>
      <a className="inline-block font-bold text-brand underline" href="#/componentes">
        Conhecer os componentes
      </a>
    </main>
  );
}
