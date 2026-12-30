import { SitePicture } from "@/components/site/SitePicture";
import { works } from "@/config/site-photos";

/** Trabajos terminados fijos (los publicados desde el sistema van en PortfolioGrid). */
export function WorksGrid({ limit }: { limit?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-3 lg:gap-8">
      {works.slice(0, limit).map((w) => (
        <li key={w.title}>
          <SitePicture photo={w.photo} sizes="(min-width: 1024px) 360px, 50vw" className="aspect-square w-full rounded-2xl object-cover" />
          <p className="mt-3 font-heading font-bold leading-snug text-brand-deep sm:text-lg">{w.title}</p>
          <p className="mt-0.5 text-sm text-ink-muted">{w.category}</p>
        </li>
      ))}
    </ul>
  );
}
