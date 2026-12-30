import Link from "next/link";
import { SitePicture } from "@/components/site/SitePicture";
import type { Work } from "@/config/site-photos";

function WorkCard({ work, sizes, frame }: { work: Work; sizes: string; frame: string }) {
  return (
    <Link href={`/portafolio/${work.slug}`} className="group block">
      <div className={`overflow-hidden rounded-md ${frame}`}>
        <SitePicture photo={work.photo} sizes={sizes} className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none" />
      </div>
      <p className="mt-4 font-heading text-xl font-medium text-brand-deep group-hover:text-brand-blue">{work.title}</p>
      <p className="mt-1 text-ink-muted">{work.category}</p>
    </Link>
  );
}

/** Trabajos terminados fijos (los publicados desde el sistema van en PortfolioGrid). */
export function WorksGrid({ works }: { works: readonly Work[] }) {
  return (
    <ul className="grid gap-x-8 gap-y-14 sm:grid-cols-2">
      {works.map((w, i) => {
        // Si sobra uno, el último ocupa todo el ancho.
        const full = i === works.length - 1 && i % 2 === 0;
        return (
          <li key={w.slug} className={`reveal ${full ? "sm:col-span-2" : ""}`}>
            <WorkCard work={w} sizes={full ? "(min-width: 1280px) 1230px, 100vw" : "(min-width: 1280px) 600px, (min-width: 640px) 50vw, 100vw"} frame={full ? "aspect-square sm:aspect-video" : "aspect-square"} />
          </li>
        );
      })}
    </ul>
  );
}

/** Cuatro trabajos grandes para el inicio, en filas de ancho alternado (7/5 y 5/7). */
export function FeaturedWorks({ works }: { works: readonly Work[] }) {
  return (
    <ul className="grid gap-x-8 gap-y-14 md:grid-cols-12">
      {works.map((w, i) => {
        const wide = i % 4 === 0 || i % 4 === 3;
        return (
          <li key={w.slug} className={`reveal ${wide ? "md:col-span-7" : "md:col-span-5"}`}>
            <WorkCard work={w} sizes={wide ? "(min-width: 768px) 700px, 100vw" : "(min-width: 768px) 500px, 100vw"} frame="aspect-square md:aspect-auto md:h-[clamp(22rem,42vw,36rem)]" />
          </li>
        );
      })}
    </ul>
  );
}
