import Link from "next/link";
import type { PublicItem } from "@/lib/public/data";

export function PortfolioGrid({ items }: { items: PublicItem[] }) {
  return (
    <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((i) => (
        <li key={i.id}>
          <Link href={`/portafolio/${i.slug}`} className="group block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.photos[0].url} alt={i.photos[0].caption ?? i.title} loading="lazy"
              className="aspect-[4/3] w-full rounded-2xl object-cover transition-opacity group-hover:opacity-90" />
            <div className="pt-4">
              <p className="font-heading text-lg font-bold text-brand-deep">{i.title}</p>
              <p className="text-sm text-ink-muted">{[i.category, i.city].filter(Boolean).join(" · ")}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
