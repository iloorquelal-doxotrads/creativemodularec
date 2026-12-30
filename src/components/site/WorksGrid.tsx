import Link from "next/link";
import { SitePicture } from "@/components/site/SitePicture";
import type { SitePhoto, Work } from "@/config/site-photos";

function WorkCard({ work, sizes, frame }: { work: Work; sizes: string; frame: string }) {
  return (
    <Link href={`/portafolio/${work.slug}`} className="group block">
      <div className={`overflow-hidden rounded-2xl ${frame}`}>
        <SitePicture photo={work.photo} sizes={sizes} className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none" />
      </div>
      <p className="mt-4 font-heading text-xl font-medium text-night group-hover:text-brand-blue">{work.title}</p>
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

/** Trabajo principal, a todo el ancho. Puede usar una toma más abierta que la de su página. */
export function LeadWork({ work, photo }: { work: Work; photo: SitePhoto }) {
  return <div className="reveal mb-14"><WorkCard work={{ ...work, photo }} sizes="(min-width: 1280px) 1230px, 100vw" frame="aspect-square sm:aspect-[2/1]" /></div>;
}
