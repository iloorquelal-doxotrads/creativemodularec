import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArticleGrid } from "@/components/site/ArticleGrid";
import { PageHero } from "@/components/site/Title";
import { QuoteCta } from "@/components/site/QuoteCta";
import { getPublishedArticles } from "@/lib/public/data";

export const metadata: Metadata = {
  title: "Tendencias e ideas para tus muebles",
  description: "Tendencias, materiales y consejos para cocinas, closets y muebles a medida, pensados para hogares y locales de Manabí.",
  alternates: { canonical: "/tendencias" },
};

export default async function Page() {
  await connection();
  const articles = await getPublishedArticles();
  return (
    <main>
      <PageHero light="Tendencias" bold="e ideas">Qué se está usando en muebles y cómo llevarlo a tu casa o a tu local.</PageHero>
      <div className="bg-mist">
        <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-24">
          {articles.length ? <ArticleGrid articles={articles} /> : (
            <p className="rounded-2xl bg-white p-6 text-night">
              Estamos preparando los primeros artículos. Mientras tanto, mira nuestro <Link href="/portafolio" className="font-semibold text-brand-blue underline">portafolio</Link>.
            </p>
          )}
        </div>
      </div>
      <QuoteCta />
    </main>
  );
}
