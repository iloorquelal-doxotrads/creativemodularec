import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { ArticleBody } from "@/components/site/ArticleBody";
import { ArticleCover, coverPhoto } from "@/components/site/ArticleCover";
import { ArticleGrid } from "@/components/site/ArticleGrid";
import { QuoteCta } from "@/components/site/QuoteCta";
import { services } from "@/config/services";
import { site } from "@/config/site";
import { articleKinds, readingMinutes } from "@/lib/articles";
import { formatDate } from "@/lib/dates";
import { getPublishedArticle, getPublishedArticles, type PublicArticle } from "@/lib/public/data";

const getArticle = cache(getPublishedArticle);

function coverImage(a: PublicArticle): string | null {
  const photo = coverPhoto(a.cover_key);
  return a.cover_url ?? (photo ? `${site.url}${photo.base}-1400.webp` : null);
}

export async function generateMetadata({ params }: PageProps<"/tendencias/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const a = await getArticle(slug);
  if (!a) return { title: "Artículo no encontrado" };
  const image = coverImage(a);
  return {
    title: a.title,
    description: a.excerpt,
    alternates: { canonical: `/tendencias/${a.slug}` },
    openGraph: { type: "article", title: a.title, description: a.excerpt, images: image ? [{ url: image }] : undefined },
  };
}

export default async function Page({ params }: PageProps<"/tendencias/[slug]">) {
  await connection();
  const { slug } = await params;
  const [a, latest] = await Promise.all([getArticle(slug), getPublishedArticles(4)]);
  if (!a) notFound();
  const photo = a.cover_url ? null : coverPhoto(a.cover_key);
  const more = latest.filter((x) => x.id !== a.id).slice(0, 3);
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.excerpt, inLanguage: "es-EC",
    datePublished: a.published_at, dateModified: a.updated_at, image: coverImage(a) ?? undefined,
    author: { "@type": "Organization", name: site.name, url: site.url }, mainEntityOfPage: `${site.url}/tendencias/${a.slug}`,
  };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <article className="mx-auto w-full max-w-3xl px-6 pb-20 pt-12">
        <Link href="/tendencias" className="text-sm text-brand-blue hover:underline">← Tendencias e ideas</Link>
        <h1 className="mt-3 text-3xl !font-semibold leading-tight sm:text-4xl">{a.title}</h1>
        <p className="mt-3 text-sm text-ink-muted">{articleKinds[a.kind]}, {formatDate(a.published_at)}, {readingMinutes(a.body)} min de lectura</p>
        <figure className="mt-7">
          <ArticleCover article={a} priority sizes="(min-width: 768px) 720px, 100vw" className="aspect-[16/9] w-full rounded-2xl" />
          {photo ? <figcaption className="mt-2 text-sm text-ink-muted">{photo.isProposal ? "Propuesta de diseño" : "Trabajo hecho por"} {photo.isProposal ? `de ${site.name}` : site.name}.</figcaption> : null}
        </figure>
        <div className="mt-6"><ArticleBody body={a.body} /></div>
        {a.sources.length ? (
          <section className="mt-10 border-t border-line pt-6 text-sm">
            <h2 className="text-base font-bold">Fuentes</h2>
            <ul className="mt-2 space-y-1">
              {a.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="text-brand-blue hover:underline">{s.title}</a></li>)}
            </ul>
          </section>
        ) : null}
      </article>
      <QuoteCta service={services.find((s) => s.slug === a.service_slug)?.name} />
      {more.length ? (
        <section className="bg-mist">
          <div className="mx-auto w-full max-w-7xl px-6 py-16">
            <h2 className="text-3xl font-bold">Sigue leyendo</h2>
            <div className="mt-8"><ArticleGrid articles={more} heading="h3" /></div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
