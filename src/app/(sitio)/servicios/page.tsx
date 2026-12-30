import type { Metadata } from "next";
import Link from "next/link";
import { QuoteCta } from "@/components/site/QuoteCta";
import { PageHero } from "@/components/site/Title";
import { SitePicture } from "@/components/site/SitePicture";
import { services } from "@/config/services";
import { site } from "@/config/site";
import { electricExperience, paymentTerms, serviceGroups } from "@/config/site-content";
import { servicePhotos } from "@/config/site-photos";

export const metadata: Metadata = {
  title: "Servicios: cocinas, closets y muebles a medida",
  description: `Cocinas modulares, closets, muebles de TV, home office, muebles de baño y mobiliario comercial a medida en ${site.city}, ${site.province}.`,
  alternates: { canonical: "/servicios" },
};

function QuoteLink({ name }: { name: string }) {
  return (
    <Link href={`/cotizar?servicio=${encodeURIComponent(name)}`} className="mt-3 inline-block font-semibold text-brand-blue hover:underline">Cotizar<span className="sr-only"> {name}</span></Link>
  );
}

export default function Page() {
  return (
    <main>
    <PageHero light="Soluciones integrales" bold="para tu espacio">
      Diseñamos y fabricamos muebles a medida en nuestro taller de {site.city}. Cada proyecto empieza con las medidas reales de tu espacio y una propuesta en 3D para que lo veas antes de fabricarlo.
    </PageHero>
    <div className="bg-mist">
    <div className="mx-auto w-full max-w-7xl px-6 pb-20 pt-4 md:pb-32">
      <ul className="mt-12 grid gap-x-8 gap-y-14 md:mt-16 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((s) => (
          <li key={s.slug} id={s.slug} className="reveal scroll-mt-28">
            {servicePhotos[s.slug] ? (
              <SitePicture photo={servicePhotos[s.slug]} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" className="aspect-square w-full rounded-2xl object-cover" />
            ) : null}
            <h2 className="mt-5 text-2xl !font-semibold">{s.name}</h2>
            <p className="mt-1 text-ink-muted">{s.summary}</p>
            <QuoteLink name={s.name} />
          </li>
        ))}
      </ul>
      <ul className="mt-16 grid gap-6 md:grid-cols-2">
        {serviceGroups.slice(1).map((g) => (
          <li key={g.title} className="rounded-3xl bg-night-card p-8 text-white md:p-10">
            <h2 className="text-2xl !font-semibold">{g.title}</h2>
            <p className="mt-2 text-white/65">{g.title === "Soluciones eléctricas" ? electricExperience : g.body}</p>
            <ul className="mt-6 list-disc space-y-2.5 pl-5 text-white/80 marker:text-brand-cyan">{g.items.map((i) => <li key={i}>{i}</li>)}</ul>
          </li>
        ))}
      </ul>
      <section className="mt-6 rounded-2xl bg-white p-6 md:p-10 text-night">
        <h2 className="font-heading text-xl !font-semibold">Condiciones de pago</h2>
        <p className="mt-2">{paymentTerms}</p>
      </section>
    </div>
    </div>
    <QuoteCta />
    </main>
  );
}
