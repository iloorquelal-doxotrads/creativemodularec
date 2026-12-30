import Link from "next/link";
import type { PublicItem } from "@/lib/public/data";

export function PortfolioGrid({ items }: { items: PublicItem[] }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((i) => (
        <li key={i.id}>
          <Link href={`/portafolio/${i.slug}`} className="group block overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.photos[0].url} alt={i.photos[0].caption ?? i.title} loading="lazy"
              className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105" />
            <div className="p-4">
              <p className="font-heading text-lg font-bold text-brand-deep">{i.title}</p>
              <p className="text-sm text-ink-muted">{[i.category, i.city].filter(Boolean).join(" · ")}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
