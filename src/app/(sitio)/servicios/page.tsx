import type { Metadata } from "next";
import Link from "next/link";
import { QuoteCta } from "@/components/site/QuoteCta";
import { ServiceIcon } from "@/components/site/ServiceIcon";
import { SitePicture } from "@/components/site/SitePicture";
import { services } from "@/config/services";
import { site } from "@/config/site";
import { sitePhotos, type SitePhoto } from "@/config/site-photos";

/** Servicios que ya tienen foto de un trabajo terminado. */
const photos: Record<string, SitePhoto> = { cocinas: sitePhotos.kitchen, "sala-tv": sitePhotos.tv };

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
    <div className="mx-auto w-full max-w-6xl px-6 pt-14">
      <h1 className="text-4xl font-bold">Servicios</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-muted">
        Diseñamos y fabricamos muebles a medida en nuestro taller de {site.city}. Cada proyecto empieza con las medidas reales de tu espacio
        y una propuesta en 3D para que lo veas antes de fabricarlo.
      </p>
      <div className="mt-12 grid gap-8 md:grid-cols-2">
        {services.filter((s) => photos[s.slug]).map((s) => (
          <article key={s.slug} id={s.slug} className="scroll-mt-28">
            <SitePicture photo={photos[s.slug]} sizes="(min-width: 768px) 480px, 100vw" className="aspect-[4/3] w-full rounded-2xl object-cover" />
            <h2 className="mt-4 text-2xl font-bold">{s.name}</h2>
            <p className="mt-2 text-ink-muted">{s.summary}</p>
            <QuoteLink name={s.name} />
          </article>
        ))}
      </div>
      <ul className="mt-14 grid gap-x-8 sm:grid-cols-2">
        {services.filter((s) => !photos[s.slug]).map((s) => (
          <li key={s.slug} id={s.slug} className="flex scroll-mt-28 gap-4 border-t border-line py-7">
            <ServiceIcon slug={s.slug} className="h-8 w-8 shrink-0 text-brand-blue" />
            <div>
              <h2 className="text-xl font-bold">{s.name}</h2>
              <p className="mt-1 text-ink-muted">{s.summary}</p>
              <QuoteLink name={s.name} />
            </div>
          </li>
        ))}
      </ul>
      <section className="mt-12 rounded-2xl bg-blue-50 p-6 text-brand-deep">
        <h2 className="font-heading text-xl font-bold">Cómo se paga</h2>
        <p className="mt-2">50 % de anticipo al aprobar la cotización y 50 % a la entrega, en efectivo o transferencia.</p>
      </section>
    </div>
    <QuoteCta />
    </main>
  );
}
