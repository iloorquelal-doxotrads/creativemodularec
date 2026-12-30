import type { Metadata } from "next";
import { connection } from "next/server";
import { DesignToReality } from "@/components/site/DesignToReality";
import { PortfolioGrid } from "@/components/site/PortfolioGrid";
import { PageHero } from "@/components/site/Title";
import { QuoteCta } from "@/components/site/QuoteCta";
import { WorksGrid } from "@/components/site/WorksGrid";
import { site } from "@/config/site";
import { works } from "@/config/site-photos";
import { getPublishedPortfolio } from "@/lib/public/data";

export const metadata: Metadata = {
  title: "Portafolio de trabajos realizados",
  description: `Muebles a medida que hemos diseñado, fabricado e instalado en ${site.city} y ${site.province}.`,
  alternates: { canonical: "/portafolio" },
};

export default async function Page() {
  await connection();
  const items = await getPublishedPortfolio();
  return (
    <main>
      <PageHero light="Espacios que" bold="hablan por sí solos">Trabajos reales que hemos diseñado, fabricado e instalado.</PageHero>
      <div className="bg-mist">
        <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-24">
          {items.length ? <div className="mb-14"><PortfolioGrid items={items} /></div> : null}
          <WorksGrid works={works.filter((w) => !items.some((i) => i.slug === w.slug))} />
        </div>
      </div>
      <section className="bg-night text-white"><div className="mx-auto w-full max-w-7xl px-6 pt-20 md:pt-32"><DesignToReality /></div></section>
      <QuoteCta />
    </main>
  );
}
