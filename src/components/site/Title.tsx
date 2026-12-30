/** Titular del sitio: primera parte fina, segunda en negrita y en su propia línea. */
export function Title({ as: H = "h2", light, bold, accent, className = "text-4xl md:text-5xl" }: { as?: "h1" | "h2"; light: string; bold: string; accent?: boolean; className?: string }) {
  return (
    <H className={`text-balance ${className}`}>
      {light} <span className={`block font-semibold ${accent ? "text-brand-cyan" : ""}`}>{bold}</span>
    </H>
  );
}

/** Etiqueta pequeña sobre un titular. */
export function Kicker({ children, dark }: { children: string; dark?: boolean }) {
  return <p className={`mb-4 text-sm font-medium uppercase tracking-[0.2em] ${dark ? "text-brand-cyan" : "text-ink-muted"}`}>{children}</p>;
}

export function Arrow() {
  return <svg viewBox="0 0 24 24" aria-hidden className="inline h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

/** Franja negra con la que empieza cada página interior. */
export function PageHero({ light, bold, children }: { light: string; bold: string; children: React.ReactNode }) {
  return (
    <section className="glow bg-night text-white">
      <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-28">
        <Title as="h1" light={light} bold={bold} accent className="text-4xl md:text-6xl" />
        <p className="mt-6 max-w-2xl text-lg text-white/65">{children}</p>
      </div>
    </section>
  );
}
