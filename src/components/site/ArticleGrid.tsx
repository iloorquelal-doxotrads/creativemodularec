import Link from "next/link";
import { ArticleCover } from "@/components/site/ArticleCover";
import { articleKinds, readingMinutes } from "@/lib/articles";
import { formatDate } from "@/lib/dates";
import type { PublicArticle } from "@/lib/public/data";

export function ArticleGrid({ articles, heading: H = "h2" }: { articles: PublicArticle[]; heading?: "h2" | "h3" }) {
  return (
    <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {articles.map((a) => (
        <li key={a.id}>
          <Link href={`/tendencias/${a.slug}`} className="group block">
            <ArticleCover article={a} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" className="aspect-[4/3] w-full rounded-2xl transition-opacity group-hover:opacity-90" />
            <p className="mt-4 text-sm text-ink-muted">{articleKinds[a.kind]}, {readingMinutes(a.body)} min de lectura</p>
            <H className="mt-1 font-heading text-xl font-bold text-brand-deep group-hover:text-brand-blue">{a.title}</H>
            <p className="mt-2 text-ink-muted">{a.excerpt}</p>
            <p className="mt-2 text-sm text-ink-muted">{formatDate(a.published_at)}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
