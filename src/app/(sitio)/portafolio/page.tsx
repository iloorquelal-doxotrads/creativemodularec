import type { Metadata } from "next";
import { connection } from "next/server";
import { DesignToReality } from "@/components/site/DesignToReality";
import { PortfolioGrid } from "@/components/site/PortfolioGrid";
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
      <div className="mx-auto w-full max-w-7xl px-6 pb-20 pt-14 md:pb-32 md:pt-24">
        <h1 className="text-5xl md:text-7xl">Portafolio</h1>
        <p className="mt-5 max-w-2xl text-lg text-ink-muted">Trabajos reales que hemos diseñado, fabricado e instalado.</p>
        {items.length ? <div className="mt-12 md:mt-16"><PortfolioGrid items={items} /></div> : null}
        <div className="mt-12 md:mt-16"><WorksGrid works={works.filter((w) => !items.some((i) => i.slug === w.slug))} /></div>
      </div>
      <DesignToReality />
      <QuoteCta />
    </main>
  );
}
