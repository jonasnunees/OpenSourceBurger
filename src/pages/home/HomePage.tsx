export function HomePage() {
  return (
    <div className="space-y-5">
      <h1 tabIndex={-1} className="font-display text-5xl font-bold">
        Open Source Burger
      </h1>
      <p className="text-muted">A nova experiência está sendo preparada.</p>
      <a className="inline-block font-bold text-brand underline" href="#/componentes">
        Conhecer os componentes
      </a>
    </div>
  );
}
