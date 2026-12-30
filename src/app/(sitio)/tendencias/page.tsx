import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArticleGrid } from "@/components/site/ArticleGrid";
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
      <div className="mx-auto w-full max-w-7xl px-6 pt-14 md:pt-24">
        <h1 className="text-5xl md:text-7xl">Tendencias e ideas</h1>
        <p className="mt-5 max-w-2xl text-lg text-ink-muted">Qué se está usando en muebles y cómo llevarlo a tu casa o a tu local.</p>
        <div className="mt-10">
          {articles.length ? <ArticleGrid articles={articles} /> : (
            <p className="rounded-md bg-blue-50 p-6 text-brand-deep">
              Estamos preparando los primeros artículos. Mientras tanto, mira nuestro <Link href="/portafolio" className="font-semibold text-brand-blue underline">portafolio</Link>.
            </p>
          )}
        </div>
      </div>
      <QuoteCta />
    </main>
  );
}
