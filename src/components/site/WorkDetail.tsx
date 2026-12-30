import Link from "next/link";
import { QuoteCta } from "@/components/site/QuoteCta";
import { SitePicture } from "@/components/site/SitePicture";
import { WorksGrid } from "@/components/site/WorksGrid";
import { works, type Work } from "@/config/site-photos";

/** Página de un trabajo fijo del sitio: foto grande, qué lleva y otros trabajos. */
export function WorkDetail({ work }: { work: Work }) {
  const index = works.indexOf(work);
  const others = [1, 2].map((n) => works[(index + n) % works.length]);
  return (
    <main className="bg-mist">
      <article className="mx-auto w-full max-w-7xl px-6 pb-20 pt-10 md:pb-32 md:pt-16">
        <Link href="/portafolio" className="font-semibold text-brand-blue hover:text-night">← Proyectos</Link>
        <div className="mt-8 grid gap-10 md:grid-cols-[7fr_5fr] md:gap-16">
          <SitePicture photo={work.photo} priority sizes="(min-width: 1280px) 700px, (min-width: 768px) 55vw, 100vw" className="h-auto w-full self-start rounded-2xl" />
          <div className="self-start md:sticky md:top-28">
            <p className="text-ink-muted">{work.category}</p>
            <h1 className="mt-3 text-4xl !font-semibold md:text-5xl">{work.title}</h1>
            <p className="mt-5 text-lg text-ink-muted">{work.summary}</p>
            <h2 className="mt-10 text-xl !font-semibold">Qué lleva</h2>
            <ul className="mt-4 border-b border-line">
              {work.details.map((d) => <li key={d} className="border-t border-line py-3.5">{d}</li>)}
            </ul>
            <Link href={`/cotizar?servicio=${encodeURIComponent(work.category)}`} className="mt-8 inline-block rounded-full bg-brand-cyan px-7 py-3.5 font-semibold text-night hover:bg-blue-200">Quiero algo parecido</Link>
          </div>
        </div>
      </article>
      <section className="border-t border-line">
        <div className="mx-auto w-full max-w-7xl px-6 py-20 md:py-28">
          <h2 className="text-4xl md:text-5xl">Otros trabajos</h2>
          <div className="mt-10 md:mt-14"><WorksGrid works={others} /></div>
        </div>
      </section>
      <QuoteCta service={work.category} />
    </main>
  );
}
