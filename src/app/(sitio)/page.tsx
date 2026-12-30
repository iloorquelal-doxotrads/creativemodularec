import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArticleGrid } from "@/components/site/ArticleGrid";
import { BrandFrame } from "@/components/site/BrandFrame";
import { BrandVideo } from "@/components/site/BrandVideo";
import { PortfolioGrid } from "@/components/site/PortfolioGrid";
import { QuoteCta } from "@/components/site/QuoteCta";
import { ServiceIcon } from "@/components/site/ServiceIcon";
import { SitePicture } from "@/components/site/SitePicture";
import { services } from "@/config/services";
import { site, siteWhatsappLink } from "@/config/site";
import { sitePhotos } from "@/config/site-photos";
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
      <section className="mx-auto grid w-full max-w-6xl items-center gap-8 px-6 pb-14 pt-8 md:grid-cols-[5fr_6fr] md:gap-12 md:py-14">
        <div>
          <h1 className="text-4xl font-extrabold leading-[1.1] sm:text-5xl">Muebles a medida para tu espacio</h1>
          <p className="mt-5 max-w-lg text-lg text-ink-muted">
            Cocinas, closets, muebles de TV y mobiliario comercial, fabricados e instalados en {site.city} y {site.province}. Antes de fabricar, ves tu mueble en 3D.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row md:flex-col lg:flex-row">
            <Link href="/cotizar" className="rounded-full bg-brand-blue px-7 py-3.5 text-center font-bold text-white hover:bg-blue-600">Cotiza tu proyecto</Link>
            {wa ? <a href={wa} target="_blank" rel="noreferrer" className="rounded-full border border-line px-7 py-3.5 text-center font-semibold text-brand-deep hover:border-brand-blue">Escríbenos por WhatsApp</a> : null}
          </div>
        </div>
        <BrandFrame>
          <SitePicture photo={sitePhotos.kitchen} priority sizes="(min-width: 768px) 600px, 100vw" className="h-full w-full object-cover" />
        </BrandFrame>
      </section>

      <section className="bg-brand-deep">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-6 py-14 md:grid-cols-[4fr_7fr] md:gap-12 md:py-20">
          <div>
            <h2 className="text-3xl font-extrabold leading-tight text-white lg:text-5xl">{site.slogan}</h2>
            <p className="mt-4 text-lg text-blue-100">Fabricamos tu mueble en nuestro taller de {site.city} y nuestro equipo lo instala en tu espacio.</p>
          </div>
          <BrandVideo />
        </div>
      </section>

      <section>
        {portfolio.length ? (
          <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-20">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-3xl font-bold md:text-4xl">Trabajos realizados</h2>
              <Link href="/portafolio" className="font-semibold text-brand-blue hover:underline">Ver el portafolio</Link>
            </div>
            <div className="mt-8"><PortfolioGrid items={portfolio} /></div>
          </div>
        ) : (
          /* Sin trabajos publicados todavía: uno solo, distinto al de la portada. */
          <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-6 py-16 md:grid-cols-[7fr_4fr] md:gap-12 md:py-20">
            <SitePicture photo={sitePhotos.tv} sizes="(min-width: 768px) 680px, 100vw" className="aspect-[4/3] w-full rounded-2xl object-cover" />
            <div>
              <h2 className="text-3xl font-bold md:text-4xl">Trabajos realizados</h2>
              <p className="mt-4 text-lg text-ink-muted">Mueble de TV flotante con escritorio y luz LED, hecho a medida.</p>
              <Link href="/portafolio" className="mt-5 inline-block font-semibold text-brand-blue hover:underline">Ver el portafolio</Link>
            </div>
          </div>
        )}
      </section>

      <section className="bg-surface-muted">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-20">
          <h2 className="text-3xl font-bold md:text-4xl">Qué hacemos</h2>
          <ul className="mt-8 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s) => (
              <li key={s.slug} className="border-t border-blue-200">
                <Link href={`/servicios#${s.slug}`} className="group flex h-full gap-4 py-6">
                  <ServiceIcon slug={s.slug} className="h-8 w-8 shrink-0 text-brand-blue" />
                  <span>
                    <span className="block font-heading text-lg font-bold text-brand-deep group-hover:text-brand-blue">{s.name}</span>
                    <span className="mt-1 block text-sm text-ink-muted">{s.summary}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="como-trabajamos" className="scroll-mt-24">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-6 py-16 md:grid-cols-2 md:gap-16 md:py-20">
          <figure className="order-last md:order-first">
            <SitePicture photo={sitePhotos.tvProposal} sizes="(min-width: 768px) 520px, 100vw" className="aspect-[4/5] w-full rounded-2xl object-cover" />
            <figcaption className="mt-3 text-sm text-ink-muted">Propuesta de diseño: así ves tu mueble antes de fabricarlo.</figcaption>
          </figure>
          <div>
            <h2 className="text-3xl font-bold md:text-4xl">Cómo trabajamos</h2>
            <ol className="mt-8 space-y-6">
              {steps.map((s, i) => (
                <li key={s.title} className="flex gap-4">
                  <span className="w-6 shrink-0 font-heading text-2xl font-bold leading-7 text-brand-blue">{i + 1}</span>
                  <div>
                    <h3 className="font-heading text-lg font-bold text-brand-deep">{s.title}</h3>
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
          <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-20">
            <h2 className="text-3xl font-bold md:text-4xl">Lo que dicen nuestros clientes</h2>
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

      {articles.length ? (
        <section>
          <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-20">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-3xl font-bold md:text-4xl">Tendencias e ideas</h2>
              <Link href="/tendencias" className="font-semibold text-brand-blue hover:underline">Ver todos los artículos</Link>
            </div>
            <div className="mt-8"><ArticleGrid articles={articles} heading="h3" /></div>
          </div>
        </section>
      ) : null}

      <section className="bg-blue-50">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-6 py-16 md:grid-cols-[4fr_7fr] md:gap-12 md:py-20">
          <h2 className="text-3xl font-bold md:text-4xl">Preguntas frecuentes</h2>
          <div className="border-b border-blue-200">
            {faqs.map((f) => (
              <details key={f.q} className="group border-t border-blue-200">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-heading text-lg font-bold text-brand-deep [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6 shrink-0 text-brand-blue transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth={2}><path d="M6 9l6 6 6-6" /></svg>
                </summary>
                <p className="pb-6 pr-10 text-ink-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <QuoteCta />
    </main>
  );
}
