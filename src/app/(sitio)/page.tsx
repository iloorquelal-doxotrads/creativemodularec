import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArticleGrid } from "@/components/site/ArticleGrid";
import { BrandVideo } from "@/components/site/BrandVideo";
import { DesignToReality } from "@/components/site/DesignToReality";
import { PortfolioGrid } from "@/components/site/PortfolioGrid";
import { QuoteCta } from "@/components/site/QuoteCta";
import { SitePicture } from "@/components/site/SitePicture";
import { FeaturedWorks } from "@/components/site/WorksGrid";
import { services } from "@/config/services";
import { site, siteWhatsappLink } from "@/config/site";
import { sitePhotos, works } from "@/config/site-photos";
import { getPublishedArticles, getPublishedPortfolio, getPublishedReviews } from "@/lib/public/data";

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

/** Solo respuestas que la empresa ya da en sus cotizaciones y servicios. */
const faqs = [
  { q: "¿Puedo ver el mueble antes de que lo fabriquen?", a: "Sí. Te enviamos una propuesta en 3D con tus medidas y colores para que la revises antes de fabricar." },
  { q: "¿Cómo se paga?", a: "50 % de anticipo al aprobar la cotización y 50 % a la entrega, en efectivo o transferencia." },
  { q: "¿Qué necesito para pedir una cotización?", a: "Una idea de lo que buscas y las medidas aproximadas. Si tienes fotos del espacio o una imagen de referencia, mándalas por WhatsApp." },
  { q: "¿Con qué material trabajan?", a: "Con melamina. Para muebles de baño usamos tableros resistentes a la humedad." },
];

export default async function HomePage() {
  await connection();
  const [portfolio, reviews, articles] = await Promise.all([getPublishedPortfolio(6), getPublishedReviews(), getPublishedArticles(3)]);
  const wa = siteWhatsappLink();

  return (
    <main className="flex flex-1 flex-col">
      <section className="relative isolate flex min-h-[calc(100svh-6.5rem)] items-end overflow-hidden bg-blue-950 md:min-h-[calc(100svh-4.25rem)]">
        {/* En celular la foto ocupa la parte de arriba para que el mueble no quede debajo del texto. */}
        <div className="absolute inset-x-0 top-0 -z-10 h-[62%] overflow-hidden md:h-full">
          <SitePicture photo={sitePhotos.hero} priority sizes="(max-width: 767px) 170vw, (max-aspect-ratio: 4/3) 134vh, 100vw" className="hero-image h-full w-full object-cover object-[54%_70%]" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-blue-950 to-transparent to-45% md:via-blue-950/80 md:via-25% md:to-55%" />
        </div>
        <div className="mx-auto grid w-full max-w-7xl gap-6 px-6 pb-28 pt-72 md:grid-cols-[7fr_5fr] md:items-end md:gap-12 md:pb-14">
          <h1 className="text-[2.6rem] leading-[1.05] text-white sm:text-6xl lg:text-7xl">Muebles a medida para tu espacio</h1>
          <div>
            <p className="max-w-lg text-lg text-blue-100">
              Cocinas, closets, muebles de TV y mobiliario comercial, fabricados e instalados en {site.city} y {site.province}. Antes de fabricar, ves tu mueble en 3D.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href="/cotizar" className="rounded-full bg-white px-7 py-3.5 text-center font-semibold text-brand-deep hover:bg-blue-100">Cotiza tu proyecto</Link>
              {wa ? <a href={wa} target="_blank" rel="noreferrer" className="rounded-full border border-white/50 px-7 py-3.5 text-center font-semibold text-white hover:border-white hover:bg-white/10">Escríbenos por WhatsApp</a> : null}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-20 md:py-32">
        <div className="grid gap-5 md:grid-cols-[7fr_5fr] md:items-end md:gap-12">
          <h2 className="text-4xl leading-[1.08] md:text-6xl">{site.slogan}</h2>
          <p className="max-w-lg text-lg text-ink-muted">Fabricamos tu mueble en nuestro taller y nuestro equipo lo instala en tu espacio.</p>
        </div>
        <BrandVideo className="reveal mt-10 md:mt-16" />
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 pb-20 md:pb-32">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-4xl md:text-5xl">Trabajos realizados</h2>
          <Link href="/portafolio" className="border-b border-brand-blue pb-1 font-semibold text-brand-blue hover:text-brand-deep">Ver todo el portafolio</Link>
        </div>
        <div className="mt-10 md:mt-14">{portfolio.length ? <PortfolioGrid items={portfolio} /> : <FeaturedWorks works={works.slice(0, 4)} />}</div>
      </section>

      <DesignToReality />

      <section className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-20 md:grid-cols-[4fr_8fr] md:gap-12 md:py-32">
        <h2 className="text-4xl md:text-5xl">Qué hacemos</h2>
        <ul className="border-b border-line">
          {services.map((s) => (
            <li key={s.slug} className="border-t border-line">
              <Link href={`/servicios#${s.slug}`} className="group grid gap-1 py-6 sm:grid-cols-[5fr_6fr] sm:items-baseline sm:gap-8">
                <span className="font-heading text-xl font-medium text-brand-deep transition-transform duration-300 group-hover:translate-x-1.5 group-hover:text-brand-blue motion-reduce:transition-none md:text-2xl">{s.name}</span>
                <span className="text-ink-muted">{s.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="como-trabajamos" className="scroll-mt-24 bg-surface-muted">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-6 py-20 md:grid-cols-2 md:gap-20 md:py-32">
          <figure className="order-last md:order-first">
            <SitePicture photo={sitePhotos.tvProposal} sizes="(min-width: 768px) 520px, 100vw" className="aspect-[4/5] w-full rounded-md object-cover" />
            <figcaption className="mt-3 text-sm text-ink-muted">Propuesta de diseño: así ves tu mueble antes de fabricarlo.</figcaption>
          </figure>
          <div>
            <h2 className="text-4xl md:text-5xl">Cómo trabajamos</h2>
            <ol className="mt-10 border-b border-line">
              {steps.map((s, i) => (
                <li key={s.title} className="flex gap-6 border-t border-line py-6">
                  <span className="w-6 shrink-0 font-heading text-xl font-medium leading-7 text-brand-blue">{i + 1}</span>
                  <div>
                    <h3 className="text-xl text-brand-deep">{s.title}</h3>
                    <p className="mt-1 text-ink-muted">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {reviews.length ? (
        <section className="bg-surface-muted">
          <div className="mx-auto w-full max-w-7xl px-6 py-20 md:py-32">
            <h2 className="text-4xl md:text-5xl">Lo que dicen nuestros clientes</h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-md border border-line bg-white p-5">
                  {r.rating ? <p className="text-amber-500" aria-label={`${r.rating} de 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p> : null}
                  <p className="mt-2 text-ink">“{r.body}”</p>
                  <p className="mt-3 text-sm font-semibold text-brand-deep">{r.client_name}{r.city ? ` · ${r.city}` : ""}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {articles.length ? (
        <section className="border-t border-line">
          <div className="mx-auto w-full max-w-7xl px-6 py-20 md:py-32">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-4xl md:text-5xl">Tendencias e ideas</h2>
              <Link href="/tendencias" className="font-semibold text-brand-blue hover:underline">Ver todos los artículos</Link>
            </div>
            <div className="mt-8"><ArticleGrid articles={articles} heading="h3" /></div>
          </div>
        </section>
      ) : null}

      <section>
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-20 md:grid-cols-[4fr_8fr] md:gap-12 md:py-32">
          <h2 className="text-4xl md:text-5xl">Preguntas frecuentes</h2>
          <div className="border-b border-line">
            {faqs.map((f) => (
              <details key={f.q} className="group border-t border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 font-heading text-lg font-medium text-brand-deep md:text-xl [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6 shrink-0 text-brand-blue transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth={2}><path d="M6 9l6 6 6-6" /></svg>
                </summary>
                <p className="pb-6 pr-10 text-ink-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <div className="border-t border-line"><QuoteCta /></div>
    </main>
  );
}
