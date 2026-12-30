import type { Metadata } from "next";
import Link from "next/link";
import { QuoteCta } from "@/components/site/QuoteCta";
import { SitePicture } from "@/components/site/SitePicture";
import { services } from "@/config/services";
import { site } from "@/config/site";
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
    <div className="mx-auto w-full max-w-7xl px-6 pt-14 md:pt-24">
      <h1 className="text-5xl md:text-7xl">Servicios</h1>
      <p className="mt-5 max-w-2xl text-lg text-ink-muted">
        Diseñamos y fabricamos muebles a medida en nuestro taller de {site.city}. Cada proyecto empieza con las medidas reales de tu espacio
        y una propuesta en 3D para que lo veas antes de fabricarlo.
      </p>
      <ul className="mt-12 grid gap-x-8 gap-y-14 md:mt-16 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((s) => (
          <li key={s.slug} id={s.slug} className="reveal scroll-mt-28">
            {servicePhotos[s.slug] ? (
              <SitePicture photo={servicePhotos[s.slug]} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" className="aspect-square w-full rounded-md object-cover" />
            ) : null}
            <h2 className="mt-5 text-2xl">{s.name}</h2>
            <p className="mt-1 text-ink-muted">{s.summary}</p>
            <QuoteLink name={s.name} />
          </li>
        ))}
      </ul>
      <section className="mt-16 rounded-md bg-surface-muted p-6 md:p-10 text-brand-deep">
        <h2 className="font-heading text-xl font-bold">Cómo se paga</h2>
        <p className="mt-2">50 % de anticipo al aprobar la cotización y 50 % a la entrega, en efectivo o transferencia.</p>
      </section>
    </div>
    <QuoteCta />
    </main>
  );
}
