import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Logo } from "@/components/brand/Logo";
import { PortfolioGrid } from "@/components/site/PortfolioGrid";
import { services } from "@/config/services";
import { site, siteWhatsappLink } from "@/config/site";
import { getPublishedPortfolio, getPublishedReviews } from "@/lib/public/data";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const steps = [
  { title: "Cuéntanos tu idea", body: "Escríbenos por WhatsApp o llena el formulario. Si tienes fotos o una imagen de referencia, mándala." },
  { title: "Medimos tu espacio", body: "Tomamos las medidas reales: paredes, columnas, ventanas, tomacorrientes." },
  { title: "Diseño 3D y cotización", body: "Te enviamos la propuesta en 3D con tus colores y la cotización detallada, para que veas tu mueble antes de fabricarlo." },
  { title: "Fabricamos en nuestro taller", body: "Cortamos, enchapamos y armamos en Manta, revisando la calidad antes de que salga." },
  { title: "Instalamos y entregamos", body: "Llevamos e instalamos el mueble, revisamos todo contigo y dejamos el lugar limpio." },
];

export default async function HomePage() {
  await connection();
  const [portfolio, reviews] = await Promise.all([getPublishedPortfolio(6), getPublishedReviews()]);
  const wa = siteWhatsappLink();

  return (
    <main className="flex flex-1 flex-col">
      <section className="relative overflow-hidden bg-brand-deep text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgb(0_193_252/0.25),transparent_55%)]" />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-10 px-6 py-16 md:flex-row md:py-24">
          <div className="flex-1 text-center md:text-left">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-cyan">Muebles a medida en {site.city}, {site.province}</p>
            <h1 className="mt-4 text-4xl font-extrabold uppercase leading-tight text-white md:text-6xl">Diseñamos espacios. Creamos soluciones.</h1>
            <p className="mt-6 max-w-xl text-lg text-blue-100">
              Cocinas, closets, muebles de TV y mobiliario comercial hechos con las medidas reales de tu espacio. Antes de fabricar, ves tu mueble en 3D.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center md:justify-start">
              <Link href="/cotizar" className="rounded-full bg-brand-cyan px-7 py-3.5 text-center text-base font-bold text-brand-deep shadow-lg hover:bg-cyan-300">Cotiza tu proyecto</Link>
              {wa ? <a href={wa} target="_blank" rel="noreferrer" className="rounded-full border border-white/40 px-7 py-3.5 text-center text-base font-semibold text-white hover:bg-white/10">Escríbenos por WhatsApp</a> : null}
            </div>
          </div>
          <div className="hidden shrink-0 rounded-3xl bg-white p-8 shadow-2xl ring-1 ring-white/10 md:block">
            <Logo height={240} priority />
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 py-16">
        <h2 className="text-3xl font-bold">Qué hacemos</h2>
        <p className="mt-2 text-ink-muted">Todo a medida, en melamina de calidad, con herrajes y acabados a tu gusto.</p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <li key={s.slug} className="rounded-2xl border border-line bg-white p-5 shadow-[var(--shadow-card)]">
              <p className="text-3xl" aria-hidden>{s.icon}</p>
              <h3 className="mt-2 font-heading text-lg font-bold text-brand-deep">{s.name}</h3>
              <p className="mt-1 text-sm text-ink-muted">{s.summary}</p>
            </li>
          ))}
        </ul>
      </section>

      {portfolio.length ? (
        <section className="bg-surface-muted">
          <div className="mx-auto w-full max-w-6xl px-6 py-16">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-3xl font-bold">Trabajos realizados</h2>
              <Link href="/portafolio" className="font-semibold text-brand-blue hover:underline">Ver todo el portafolio →</Link>
            </div>
            <div className="mt-8"><PortfolioGrid items={portfolio} /></div>
          </div>
        </section>
      ) : null}

      <section id="como-trabajamos" className="mx-auto w-full max-w-6xl scroll-mt-24 px-6 py-16">
        <h2 className="text-3xl font-bold">Cómo trabajamos</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-5">
          {steps.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-line bg-white p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-blue font-heading text-lg font-bold text-white">{i + 1}</span>
              <h3 className="mt-3 font-heading font-bold text-brand-deep">{s.title}</h3>
              <p className="mt-1 text-sm text-ink-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {reviews.length ? (
        <section className="bg-surface-muted">
          <div className="mx-auto w-full max-w-6xl px-6 py-16">
            <h2 className="text-3xl font-bold">Lo que dicen nuestros clientes</h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-2xl border border-line bg-white p-5">
                  {r.rating ? <p className="text-amber-500" aria-label={`${r.rating} de 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p> : null}
                  <p className="mt-2 text-ink">“{r.body}”</p>
                  <p className="mt-3 text-sm font-semibold text-brand-deep">{r.client_name}{r.city ? ` · ${r.city}` : ""}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section className="bg-brand-blue text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-6 py-14 text-center">
          <h2 className="text-3xl font-bold text-white">¿Tienes un espacio que quieres aprovechar?</h2>
          <p className="max-w-xl text-blue-50">Cuéntanos qué necesitas y te respondemos por WhatsApp.</p>
          <Link href="/cotizar" className="rounded-full bg-white px-8 py-3.5 text-base font-bold text-brand-deep hover:bg-blue-50">Cotiza tu proyecto</Link>
        </div>
      </section>
    </main>
  );
}
