import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArticleGrid } from "@/components/site/ArticleGrid";
import { BrandVideo } from "@/components/site/BrandVideo";
import { ContactSection } from "@/components/site/ContactSection";
import { DesignToReality } from "@/components/site/DesignToReality";
import { PortfolioGrid } from "@/components/site/PortfolioGrid";
import { SitePicture } from "@/components/site/SitePicture";
import { Arrow, Kicker, Title } from "@/components/site/Title";
import { LeadWork, WorksGrid } from "@/components/site/WorksGrid";
import { siteWhatsappLink } from "@/config/site";
import { facts, processSteps, serviceGroups, story, values } from "@/config/site-content";
import { findWork, sitePhotos, works } from "@/config/site-photos";
import { getPublishedArticles, getPublishedPortfolio, getPublishedReviews } from "@/lib/public/data";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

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
  const lead = findWork("mueble-tv-sala");

  return (
    <main className="flex flex-1 flex-col">
      <section className="glow relative isolate flex min-h-[calc(100svh-4.25rem)] items-start overflow-hidden bg-night text-white lg:items-center">
        {/* En celular la foto va debajo del texto; en computadora, a la derecha, fundida en el negro. */}
        <div className="absolute inset-x-0 bottom-0 -z-10 h-72 sm:h-[26rem] overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_45%)] lg:inset-y-0 lg:left-[34%] lg:h-full lg:[mask-image:linear-gradient(to_right,transparent,rgb(0_0_0/0.35)_30%,black_70%)]">
          <SitePicture photo={sitePhotos.hero} priority sizes="(max-width: 1023px) 110vw, 85vw" className="hero-image h-full w-full object-cover object-[54%_62%] brightness-90 lg:object-[52%_60%]" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-night/80 to-transparent to-35%" />
        </div>
        <div className="mx-auto w-full max-w-7xl px-6 pb-80 sm:pb-[27rem] pt-12 lg:py-20">
          <p className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-night/60 px-4 py-2 text-sm text-white/85">
            <span aria-hidden className="h-2 w-2 rounded-full bg-brand-cyan" />Diseño arquitectónico y smart spaces
          </p>
          <h1 className="mt-7 max-w-3xl text-[2.4rem] !leading-[1.12] sm:text-6xl lg:max-w-lg lg:text-5xl xl:max-w-3xl xl:text-7xl">
            Diseñamos, fabricamos e instalamos espacios <span className="bg-gradient-to-r from-brand-cyan to-blue-300 bg-clip-text font-semibold text-transparent">modernos.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-white/75 md:text-xl">Mobiliario personalizado, diseño 3D e instalaciones profesionales para hogares y negocios en Ecuador.</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <a href={wa ?? "/cotizar"} {...(wa ? { target: "_blank", rel: "noreferrer" } : {})} className="inline-flex items-center justify-center gap-3 rounded-full bg-brand-cyan px-8 py-4 font-semibold text-night hover:bg-blue-200">{wa ? "Cotizar por WhatsApp" : "Cotiza tu proyecto"} <Arrow /></a>
            <Link href="/portafolio" className="rounded-full border border-white/30 bg-night/40 px-8 py-4 text-center font-medium text-white hover:border-white">Ver proyectos</Link>
          </div>
          <p className="mt-8 text-sm text-white/65">Cotización gratuita, respuesta en 24 horas y proyectos en todo Ecuador.</p>
        </div>
      </section>

      <section id="nosotros" className="scroll-mt-16 bg-mist">
        <div className="mx-auto grid w-full max-w-7xl gap-12 px-6 py-20 md:py-32 lg:grid-cols-2 lg:items-center lg:gap-20">
          <figure className="reveal">
            <BrandVideo className="shadow-2xl shadow-night/15" />
            <figcaption className="mt-5 text-lg">Fabricamos tu mueble en nuestro taller y nuestro equipo lo instala en tu espacio.</figcaption>
          </figure>
          <div>
            <Kicker>Nuestra historia</Kicker>
            <Title light="Creatividad y oficio" bold="desde la familia" />
            <div className="mt-7 space-y-4 text-lg text-ink-muted">{story.map((p) => <p key={p}>{p}</p>)}</div>
            <p className="mt-7 font-semibold">Esposo, padre e hija. Una familia ecuatoriana.</p>
          </div>
        </div>
      </section>

      <section className="glow bg-night text-white">
        <div className="mx-auto w-full max-w-7xl px-6 py-20 md:py-32">
          <div className="text-center"><Kicker dark>Servicios</Kicker><Title light="Soluciones integrales" bold="para tu espacio" /></div>
          <ul className="mt-12 grid gap-6 md:mt-16 lg:grid-cols-3">
            {serviceGroups.map((g) => (
              <li key={g.title} className="reveal rounded-3xl border border-white/10 bg-night-card p-8 lg:p-10">
                <svg viewBox="0 0 24 24" aria-hidden className="h-14 w-14 rounded-2xl border border-brand-cyan/30 bg-brand-cyan/10 p-3.5 text-brand-cyan" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"><path d={g.icon} /></svg>
                <h3 className="mt-7 text-xl">{g.title}</h3>
                <p className="mt-2 text-white/65">{g.body}</p>
                <ul className="mt-6 list-disc space-y-2.5 pl-5 text-white/80 marker:text-brand-cyan">{g.items.map((i) => <li key={i}>{i}</li>)}</ul>
              </li>
            ))}
          </ul>
          <p className="mt-12 text-center"><Link href="/servicios" className="inline-flex items-center gap-2 font-semibold text-brand-cyan hover:text-white">Ver todos los servicios <Arrow /></Link></p>
        </div>
      </section>

      <section className="bg-mist">
        <div className="mx-auto w-full max-w-7xl px-6 py-20 md:py-32">
          <Kicker>Proyectos</Kicker>
          <div className="flex flex-wrap items-end justify-between gap-5">
            <Title light="Espacios que" bold="hablan por sí solos" />
            <Link href="/portafolio" className="inline-flex items-center gap-2 font-semibold hover:text-brand-blue">Ver portafolio completo <Arrow /></Link>
          </div>
          <div className="mt-10 md:mt-14">
            {portfolio.length ? <PortfolioGrid items={portfolio} /> : (
              <>
                {lead ? <LeadWork work={lead} photo={sitePhotos.hero} /> : null}
                <WorksGrid works={works.slice(0, 4)} />
              </>
            )}
          </div>
        </div>
      </section>

      <section id="como-trabajamos" className="glow scroll-mt-16 bg-night text-white">
        <div className="mx-auto w-full max-w-7xl px-6 py-20 md:py-32">
          <div className="text-center"><Kicker dark>Nuestro proceso</Kicker><Title light="De la idea a la" bold="instalación" /></div>
          <ol className="mt-12 grid gap-10 sm:grid-cols-2 md:mt-16 lg:grid-cols-4 lg:gap-8">
            {processSteps.map((s, i) => (
              <li key={s.title} className="reveal">
                <div className="flex items-center gap-6">
                  <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-night-card font-heading text-2xl font-semibold">0{i + 1}</span>
                  {i < processSteps.length - 1 ? <span aria-hidden className="hidden h-px flex-1 bg-white/15 lg:block" /> : null}
                </div>
                <h3 className="mt-6 text-xl">{s.title}</h3>
                <p className="mt-2 text-white/65">{s.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-20 md:mt-28"><DesignToReality /></div>
        </div>
      </section>

      <section className="bg-mist">
        <div className="mx-auto w-full max-w-7xl px-6 py-20 md:py-32">
          <div className="text-center"><Kicker>Confianza</Kicker><Title light="Respaldados por" bold="nuestros valores" /></div>
          <dl className="mt-12 grid grid-cols-2 gap-8 text-center md:mt-16 lg:grid-cols-4">
            {facts.map((f) => (
              <div key={f.label} className="flex flex-col-reverse justify-end"><dt className="mt-2 text-ink-muted">{f.label}</dt><dd className="font-heading text-5xl font-light tracking-tight md:text-6xl">{f.value}</dd></div>
            ))}
          </dl>
          <ul className="mt-14 grid gap-6 md:grid-cols-3">
            {values.map((v) => <li key={v.title} className="reveal rounded-3xl bg-white p-8"><h3 className="text-xl">{v.title}</h3><p className="mt-3 text-ink-muted">{v.body}</p></li>)}
          </ul>
        </div>
      </section>

      {reviews.length ? (
        <section className="bg-mist">
          <div className="mx-auto w-full max-w-7xl px-6 py-20 md:py-32">
            <Title light="Lo que dicen" bold="nuestros clientes" />
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-2xl border border-line bg-white p-5">
                  {r.rating ? <p className="text-amber-500" aria-label={`${r.rating} de 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p> : null}
                  <p className="mt-2 text-ink">“{r.body}”</p>
                  <p className="mt-3 text-sm font-semibold text-night">{r.client_name}{r.city ? ` · ${r.city}` : ""}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {articles.length ? (
        <section className="border-b border-line bg-white">
          <div className="mx-auto w-full max-w-7xl px-6 py-20 md:py-32">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <Title light="Tendencias" bold="e ideas" />
              <Link href="/tendencias" className="inline-flex items-center gap-2 font-semibold hover:text-brand-blue">Ver todos los artículos <Arrow /></Link>
            </div>
            <div className="mt-8"><ArticleGrid articles={articles} heading="h3" /></div>
          </div>
        </section>
      ) : null}

      <section className="bg-white">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-20 md:grid-cols-[4fr_8fr] md:gap-12 md:py-32">
          <Title light="Preguntas" bold="frecuentes" />
          <div className="border-b border-line">
            {faqs.map((f) => (
              <details key={f.q} className="group border-t border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 font-heading text-lg font-medium text-night md:text-xl [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6 shrink-0 text-brand-blue transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth={2}><path d="M6 9l6 6 6-6" /></svg>
                </summary>
                <p className="pb-6 pr-10 text-ink-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <ContactSection />
    </main>
  );
}
